/**
 * Email rendering (pure, no I/O): TipTap JSON document -> email-safe HTML + plain text.
 *
 * - Table-based 600px layout with inline styles (works in Outlook/Gmail/Apple Mail).
 * - Merge fields ({{contact.first_name}}) are resolved from a flat value map; values are
 *   HTML-escaped, never re-interpreted, and unresolved tokens render as empty strings —
 *   braces from the template never reach the recipient.
 * - Link/button/image URLs are validated (http/https/mailto/tel; images https only).
 * - The final HTML is passed through a strict sanitize-html allowlist.
 */
import sanitizeHtml from 'sanitize-html';
import { asDoc, escapeHtml, isHttpsImage, resolveText, resolveUrl, validateUrl, type DocNode, type EmailDoc, type MergeValues } from './template';
export * from './template';

export type EmailCategory = 'transactional' | 'promotional';

export type EmailLayout = {
  siteUrl: string;
  businessName: string;
  /** Required for promotional emails (shown in the footer). */
  mailingAddress?: string | null;
  /** Required for promotional emails. */
  unsubscribeUrl?: string | null;
};

export type RenderInput = {
  doc: unknown;
  subject: string;
  preheader?: string | null;
  category: EmailCategory;
  values: MergeValues;
  layout: EmailLayout;
};

export type RenderOutput = { subject: string; preheader: string; html: string; text: string };

export const BRAND = { navy: '#203056', text: '#1e293b', muted: '#64748b', bg: '#f1f5f9', link: '#1d4ed8' };
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

// ---------------------------------------------------------------------------
// Document → HTML / text
// ---------------------------------------------------------------------------
const ALIGN = new Set(['left', 'center', 'right', 'justify']);
const alignOf = (n: DocNode) => {
  const a = n.attrs?.textAlign;
  return typeof a === 'string' && ALIGN.has(a) ? a : 'left';
};

type Ctx = { values: MergeValues };

function renderInline(nodes: DocNode[] | undefined, ctx: Ctx): string {
  if (!nodes) return '';
  return nodes
    .map((n) => {
      if (n.type === 'hardBreak') return '<br>';
      if (n.type === 'image') return renderImage(n, true);
      if (n.type !== 'text' || typeof n.text !== 'string') return '';
      let html = escapeHtml(resolveText(n.text, ctx.values));
      const marks = n.marks ?? [];
      for (const m of marks) {
        if (m.type === 'bold') html = `<strong style="font-weight:700">${html}</strong>`;
        else if (m.type === 'italic') html = `<em>${html}</em>`;
        else if (m.type === 'underline') html = `<u>${html}</u>`;
        else if (m.type === 'strike') html = `<s>${html}</s>`;
        else if (m.type === 'code') html = `<code style="font-family:Menlo,Consolas,monospace;font-size:14px;background:#f1f5f9;padding:1px 4px;border-radius:4px">${html}</code>`;
      }
      const link = marks.find((m) => m.type === 'link');
      if (link) {
        const href = resolveUrl(String(link.attrs?.href ?? ''), ctx.values);
        if (href) html = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" style="color:${BRAND.link};text-decoration:underline">${html}</a>`;
      }
      return html;
    })
    .join('');
}

function renderImage(n: DocNode, inline = false): string {
  const src = n.attrs?.src;
  if (!isHttpsImage(src)) return '';
  const alt = escapeHtml(String(n.attrs?.alt ?? ''));
  const img = `<img src="${escapeHtml(src)}" alt="${alt}" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;outline:none;text-decoration:none;border-radius:8px">`;
  return inline ? img : `<div style="margin:0 0 16px">${img}</div>`;
}

const P_STYLE = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.6;color:${BRAND.text}`;
const H_STYLE: Record<number, string> = {
  1: `margin:0 0 16px;font-family:${FONT};font-size:26px;line-height:1.3;font-weight:700;color:${BRAND.navy}`,
  2: `margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;font-weight:700;color:${BRAND.navy}`,
  3: `margin:0 0 12px;font-family:${FONT};font-size:18px;line-height:1.4;font-weight:700;color:${BRAND.navy}`,
};

function renderBlocks(nodes: DocNode[] | undefined, ctx: Ctx, inList = false): string {
  if (!nodes) return '';
  return nodes.map((n) => renderBlock(n, ctx, inList)).join('');
}

function renderBlock(n: DocNode, ctx: Ctx, inList: boolean): string {
  switch (n.type) {
    case 'paragraph': {
      const inner = renderInline(n.content, ctx);
      const style = inList ? P_STYLE.replace('margin:0 0 16px', 'margin:0') : P_STYLE;
      return `<p style="${style};text-align:${alignOf(n)}">${inner || '&nbsp;'}</p>`;
    }
    case 'heading': {
      const level = Math.min(3, Math.max(1, Number(n.attrs?.level ?? 2)));
      return `<h${level} style="${H_STYLE[level]};text-align:${alignOf(n)}">${renderInline(n.content, ctx)}</h${level}>`;
    }
    case 'bulletList':
    case 'orderedList': {
      const tag = n.type === 'bulletList' ? 'ul' : 'ol';
      const items = (n.content ?? [])
        .map((li) => `<li style="margin:0 0 6px;font-family:${FONT};font-size:16px;line-height:1.6;color:${BRAND.text}">${renderBlocks(li.content, ctx, true)}</li>`)
        .join('');
      return `<${tag} style="margin:0 0 16px;padding-left:24px">${items}</${tag}>`;
    }
    case 'blockquote':
      return `<blockquote style="margin:0 0 16px;padding:4px 0 4px 16px;border-left:3px solid #cbd5e1;color:${BRAND.muted}">${renderBlocks(n.content, ctx)}</blockquote>`;
    case 'horizontalRule':
      return `<hr style="border:0;border-top:1px solid #e2e8f0;margin:24px 0">`;
    case 'image':
      return renderImage(n);
    case 'emailButton':
      return renderButton(n, ctx);
    default:
      // Unknown nodes: render their inline text content conservatively.
      return n.content ? renderBlocks(n.content, ctx, inList) : '';
  }
}

function renderButton(n: DocNode, ctx: Ctx): string {
  const label = resolveText(String(n.attrs?.label ?? ''), ctx.values).trim();
  const href = resolveUrl(String(n.attrs?.href ?? ''), ctx.values);
  if (!label || !href) return '';
  const align = alignOf(n) === 'center' ? 'center' : alignOf(n) === 'right' ? 'right' : 'left';
  return (
    `<table role="presentation" border="0" cellspacing="0" cellpadding="0" align="${align}" style="margin:8px 0 24px">` +
    `<tr><td align="center" bgcolor="${BRAND.navy}" style="border-radius:8px;background:${BRAND.navy}">` +
    `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:600;line-height:1.2;color:#ffffff;text-decoration:none;border-radius:8px">${escapeHtml(label)}</a>` +
    `</td></tr></table><div style="clear:both;line-height:0;font-size:0">&nbsp;</div>`
  );
}

// ---------------------------------------------------------------------------
// Plain text
// ---------------------------------------------------------------------------
function inlineText(nodes: DocNode[] | undefined, ctx: Ctx): string {
  if (!nodes) return '';
  return nodes
    .map((n) => {
      if (n.type === 'hardBreak') return '\n';
      if (n.type !== 'text' || typeof n.text !== 'string') return '';
      const t = resolveText(n.text, ctx.values);
      const link = n.marks?.find((m) => m.type === 'link');
      if (link) {
        const href = resolveUrl(String(link.attrs?.href ?? ''), ctx.values);
        if (href) {
          const shown = href.replace(/^(mailto|tel):/i, '');
          const sameNumber = /^tel:/i.test(href) && shown.replace(/\D/g, '').endsWith(t.replace(/\D/g, '')) && t.replace(/\D/g, '').length >= 7;
          if (shown !== t.trim() && !sameNumber) return `${t} (${shown})`;
        }
      }
      return t;
    })
    .join('');
}

function blocksText(nodes: DocNode[] | undefined, ctx: Ctx, prefix = ''): string[] {
  const out: string[] = [];
  for (const n of nodes ?? []) {
    switch (n.type) {
      case 'paragraph':
        out.push(prefix + inlineText(n.content, ctx));
        break;
      case 'heading':
        out.push(prefix + inlineText(n.content, ctx));
        break;
      case 'bulletList':
      case 'orderedList':
        (n.content ?? []).forEach((li, i) => {
          const marker = n.type === 'bulletList' ? '- ' : `${i + 1}. `;
          const lines = blocksText(li.content, ctx).filter((l) => l.trim() !== '');
          out.push(lines.map((l, j) => (j === 0 ? marker : '   ') + l).join('\n'));
        });
        break;
      case 'blockquote':
        out.push(...blocksText(n.content, ctx, '> '));
        break;
      case 'horizontalRule':
        out.push('----------');
        break;
      case 'image':
        if (isHttpsImage(n.attrs?.src) && n.attrs?.alt) out.push(`[${String(n.attrs.alt)}]`);
        break;
      case 'emailButton': {
        const label = resolveText(String(n.attrs?.label ?? ''), ctx.values).trim();
        const href = resolveUrl(String(n.attrs?.href ?? ''), ctx.values);
        if (label && href) out.push(`${label}: ${href.replace(/^(mailto|tel):/i, '')}`);
        break;
      }
      default:
        if (n.content) out.push(...blocksText(n.content, ctx, prefix));
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------
const SANITIZE: sanitizeHtml.IOptions = {
  allowedTags: ['table', 'tbody', 'thead', 'tr', 'td', 'th', 'p', 'h1', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'img', 'ul', 'ol', 'li', 'br', 'hr', 'span', 'div', 'blockquote', 'code', 'center'],
  allowedAttributes: {
    '*': ['style', 'align', 'valign', 'width', 'height', 'bgcolor', 'role', 'border', 'cellpadding', 'cellspacing', 'dir', 'lang', 'class'],
    a: ['href', 'target', 'rel', 'style'],
    img: ['src', 'alt', 'width', 'height', 'style', 'border'],
  },
  allowedClasses: { span: ['preheader'] },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['https', 'http'] },
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
};

export function sanitizeEmailHtml(fragment: string) {
  return sanitizeHtml(fragment, SANITIZE);
}

function footerHtml(category: EmailCategory, layout: EmailLayout) {
  const parts = [`<p style="margin:0 0 6px;font-family:${FONT};font-size:13px;line-height:1.5;color:${BRAND.muted};font-weight:600">${escapeHtml(layout.businessName)}</p>`];
  if (category === 'promotional') {
    if (layout.mailingAddress) parts.push(`<p style="margin:0 0 6px;font-family:${FONT};font-size:12px;line-height:1.5;color:${BRAND.muted}">${escapeHtml(layout.mailingAddress).replace(/\r?\n/g, '<br>')}</p>`);
    const u = layout.unsubscribeUrl ? validateUrl(layout.unsubscribeUrl) : null;
    if (u) parts.push(`<p style="margin:0;font-family:${FONT};font-size:12px;line-height:1.5;color:${BRAND.muted}">Don’t want these emails? <a href="${escapeHtml(u)}" target="_blank" rel="noopener noreferrer" style="color:${BRAND.muted};text-decoration:underline">Unsubscribe</a></p>`);
  }
  return parts.join('');
}

function footerText(category: EmailCategory, layout: EmailLayout) {
  const lines = ['--', layout.businessName];
  if (category === 'promotional') {
    if (layout.mailingAddress) lines.push(layout.mailingAddress);
    if (layout.unsubscribeUrl) lines.push(`Unsubscribe: ${layout.unsubscribeUrl}`);
  }
  return lines.join('\n');
}

export function wrapLayout(bodyHtml: string, opts: { subject: string; preheader: string; category: EmailCategory; layout: EmailLayout }): string {
  const { layout } = opts;
  const logo = `${layout.siteUrl.replace(/\/$/, '')}/site-assets/brand/logo.png`;
  const pre = opts.preheader
    ? `<span class="preheader" style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;color:transparent">${escapeHtml(opts.preheader)}${'&#8199;&#65279;&#847; '.repeat(40)}</span>`
    : '';
  const inner =
    pre +
    `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" bgcolor="${BRAND.bg}" style="background:${BRAND.bg};width:100%">` +
    `<tr><td align="center" style="padding:24px 12px">` +
    `<table role="presentation" width="600" border="0" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0">` +
    `<tr><td align="left" bgcolor="${BRAND.navy}" style="background:${BRAND.navy};padding:18px 32px;border-radius:12px 12px 0 0">` +
    `<table role="presentation" border="0" cellspacing="0" cellpadding="0"><tr>` +
    `<td valign="middle" style="padding-right:12px"><img src="${escapeHtml(logo)}" alt="" width="44" height="44" style="display:block;width:44px;height:44px;border:0;border-radius:22px;background:#ffffff"></td>` +
    `<td valign="middle" style="font-family:${FONT};font-size:18px;font-weight:700;color:#ffffff">${escapeHtml(layout.businessName)}</td>` +
    `</tr></table></td></tr>` +
    `<tr><td align="left" style="padding:32px 32px 16px">${bodyHtml}</td></tr>` +
    `</table>` +
    `<table role="presentation" width="600" border="0" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px">` +
    `<tr><td align="center" style="padding:20px 32px;text-align:center">${footerHtml(opts.category, layout)}</td></tr></table>` +
    `</td></tr></table>`;
  return (
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting">' +
    '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">' +
    `<title>${escapeHtml(opts.subject)}</title></head>` +
    `<body style="margin:0;padding:0;background:${BRAND.bg};-webkit-text-size-adjust:100%">${sanitizeEmailHtml(inner)}</body></html>`
  );
}

/** Render subject/preheader/body. Pure and deterministic for the same input. */
export function renderEmail(input: RenderInput): RenderOutput {
  const ctx: Ctx = { values: input.values };
  const doc = asDoc(input.doc);
  const subject = resolveText(input.subject, input.values).replace(/\s+/g, ' ').trim();
  const preheader = resolveText(input.preheader ?? '', input.values).replace(/\s+/g, ' ').trim();
  const body = renderBlocks(doc.content, ctx);
  const html = wrapLayout(body, { subject, preheader, category: input.category, layout: input.layout });
  const textBody = blocksText(doc.content, ctx)
    .join('\n\n')
    .replace(/ /g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const text = `${textBody}\n\n${footerText(input.category, input.layout)}\n`;
  return { subject, preheader, html, text };
}

// ---------------------------------------------------------------------------
// System emails (heading + paragraphs + optional button) share the same layout
// ---------------------------------------------------------------------------
export function systemDoc(input: { heading?: string; paragraphs: string[]; button?: { label: string; href: string } }): EmailDoc {
  const content: DocNode[] = [];
  if (input.heading) content.push({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: input.heading }] });
  for (const p of input.paragraphs) content.push({ type: 'paragraph', content: p ? [{ type: 'text', text: p }] : [] });
  if (input.button) content.push({ type: 'emailButton', attrs: { label: input.button.label, href: input.button.href } });
  return { type: 'doc', content };
}

