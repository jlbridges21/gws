/**
 * Pure template helpers shared by the browser editor and the server renderer:
 * document types, merge-token resolution, URL validation and template validation.
 * (No sanitize-html here so it stays light in client bundles.)
 */
import { MERGE_FIELD_MAP, TOKEN_RE, sampleValues, validateTokens, type MergeContextKind, type TokenIssue } from './merge-fields';

export type Mark = { type: string; attrs?: Record<string, unknown> };
export type DocNode = { type: string; attrs?: Record<string, unknown>; content?: DocNode[]; text?: string; marks?: Mark[] };
export type EmailDoc = { type: 'doc'; content?: DocNode[] };

export type MergeValues = Record<string, string | null | undefined>;

// ---------------------------------------------------------------------------
// Escaping & merge resolution
// ---------------------------------------------------------------------------
export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Replace tokens with raw (unescaped) values. Template braces that don't form a token are dropped. */
export function resolveText(input: string, values: MergeValues): string {
  let out = '';
  let last = 0;
  for (const m of input.matchAll(TOKEN_RE)) {
    out += stripBraces(input.slice(last, m.index));
    out += values[m[1]] ?? '';
    last = (m.index ?? 0) + m[0].length;
  }
  out += stripBraces(input.slice(last));
  return out;
}
const stripBraces = (s: string) => s.replace(/\{\{|\}\}/g, '');

const SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/**
 * Resolve tokens inside a URL and validate it. Returns null when the result is not a safe,
 * absolute http/https/mailto/tel URL. Values inside tel: are reduced to digits (and a leading +).
 */
export function resolveUrl(input: string | null | undefined, values: MergeValues): string | null {
  if (!input) return null;
  const raw = input.trim();
  if (/^tel:/i.test(raw)) {
    const rest = resolveText(raw.slice(4), values);
    const plus = rest.trim().startsWith('+') ? '+' : '';
    const digits = rest.replace(/\D/g, '');
    return digits.length >= 3 ? `tel:${plus}${digits}` : null;
  }
  let out = '';
  let last = 0;
  for (const m of raw.matchAll(TOKEN_RE)) {
    out += stripBraces(raw.slice(last, m.index));
    const v = values[m[1]] ?? '';
    const def = MERGE_FIELD_MAP.get(m[1]);
    const wholeUrl = m.index === 0 && m[0].length === raw.length;
    // URL-valued fields (or a token that is the whole href) are inserted as-is and validated below;
    // anything else is percent-encoded so it can't change the URL structure.
    out += def?.url || wholeUrl ? v : /^mailto:/i.test(raw) ? v.replace(/[\s<>"]/g, '') : encodeURIComponent(v);
    last = (m.index ?? 0) + m[0].length;
  }
  out += stripBraces(raw.slice(last));
  return validateUrl(out);
}

export function validateUrl(u: string): string | null {
  const s = u.trim();
  if (!s) return null;
  try {
    const url = new URL(s);
    if (!SAFE_SCHEMES.has(url.protocol)) return null;
    if ((url.protocol === 'http:' || url.protocol === 'https:') && !url.hostname) return null;
    if (url.protocol === 'mailto:' && !/^[^@\s]+@[^@\s]+\.[^@\s]+/.test(decodeURIComponent(url.pathname))) return null;
    return url.protocol === 'mailto:' || url.protocol === 'tel:' ? s : url.toString();
  } catch {
    return null;
  }
}

export function isHttpsImage(u: unknown): u is string {
  if (typeof u !== 'string') return false;
  try {
    const url = new URL(u);
    return url.protocol === 'https:' && !!url.hostname;
  } catch {
    return false;
  }
}

export function asDoc(doc: unknown): EmailDoc {
  if (doc && typeof doc === 'object' && (doc as EmailDoc).type === 'doc') return doc as EmailDoc;
  return { type: 'doc', content: [] };
}

// ---------------------------------------------------------------------------
// Validation (used when saving templates)
// ---------------------------------------------------------------------------
export type TemplateIssue = { where: string; message: string };

function walk(nodes: DocNode[] | undefined, fn: (n: DocNode) => void) {
  for (const n of nodes ?? []) {
    fn(n);
    walk(n.content, fn);
  }
}

export function validateTemplate(t: { subject: string; preheader?: string | null; doc: unknown }, ctx: MergeContextKind): TemplateIssue[] {
  const issues: TemplateIssue[] = [];
  const add = (where: string, list: TokenIssue[]) => list.forEach((i) => issues.push({ where, message: i.message }));
  if (!t.subject.trim()) issues.push({ where: 'Subject', message: 'Add a subject line.' });
  if (t.subject.length > 300) issues.push({ where: 'Subject', message: 'The subject is too long (300 characters max).' });
  add('Subject', validateTokens(t.subject, ctx));
  if (t.preheader) add('Preview text', validateTokens(t.preheader, ctx));
  const doc = asDoc(t.doc);
  if (JSON.stringify(doc).length > 200_000) issues.push({ where: 'Body', message: 'The email is too large.' });
  const samples = sampleValues(ctx);
  let hasContent = false;
  walk(doc.content, (n) => {
    if (n.type === 'text' && n.text) {
      if (n.text.trim()) hasContent = true;
      add('Body', validateTokens(n.text, ctx));
      const link = n.marks?.find((m) => m.type === 'link');
      if (link) {
        const href = String(link.attrs?.href ?? '');
        add('Link', validateTokens(href, ctx));
        if (!resolveUrl(href, samples)) issues.push({ where: 'Link', message: `The link “${href}” isn’t a valid web, email or phone link.` });
      }
    } else if (n.type === 'emailButton') {
      hasContent = true;
      const label = String(n.attrs?.label ?? '');
      const href = String(n.attrs?.href ?? '');
      if (!label.trim()) issues.push({ where: 'Button', message: 'A button is missing its text.' });
      add('Button', validateTokens(label, ctx));
      add('Button link', validateTokens(href, ctx));
      if (!resolveUrl(href, samples)) issues.push({ where: 'Button', message: `The button link “${href || '(empty)'}” isn’t a valid web, email or phone link.` });
    } else if (n.type === 'image') {
      hasContent = true;
      if (!isHttpsImage(n.attrs?.src)) issues.push({ where: 'Image', message: 'Images must use a secure web address starting with https://.' });
    }
  });
  if (!hasContent) issues.push({ where: 'Body', message: 'The email body is empty.' });
  // de-duplicate
  const seen = new Set<string>();
  return issues.filter((i) => {
    const k = i.where + i.message;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** JSON with sorted keys, for comparing values that went through Postgres jsonb (which reorders keys). */
export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v as object)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}
