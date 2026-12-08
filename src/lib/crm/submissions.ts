/** Helpers to show the complete original content of a website form submission. */

type Json = unknown;

export type SubmissionField = { id: string; label: string; value: string };

const HIDDEN_KEYS = new Set(['files', 'anonymized', 'website', 'turnstileToken', 'cf-turnstile-response']);

const humanize = (id: string) => {
  const s = id.replace(/[_-]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Accepts the shapes a form snapshot may have: {fields:[{id,label}]}, [{id,label}] or {id: label}. */
export function snapshotLabels(snapshot: Json): { labels: Record<string, string>; order: string[]; formName: string | null } {
  const labels: Record<string, string> = {};
  const order: string[] = [];
  let formName: string | null = null;
  const take = (arr: unknown[]) => {
    for (const f of arr) {
      if (f && typeof f === 'object') {
        const o = f as Record<string, unknown>;
        const id = (o.id ?? o.key ?? o.name) as string | undefined;
        const label = (o.label ?? o.title ?? o.name) as string | undefined;
        if (id) {
          labels[id] = label ? String(label) : humanize(id);
          order.push(id);
        }
      }
    }
  };
  if (Array.isArray(snapshot)) take(snapshot);
  else if (snapshot && typeof snapshot === 'object') {
    const o = snapshot as Record<string, unknown>;
    if (typeof o.name === 'string') formName = o.name;
    else if (typeof o.title === 'string') formName = o.title;
    if (Array.isArray(o.fields)) take(o.fields);
    else if (o.labels && typeof o.labels === 'object') {
      for (const [k, v] of Object.entries(o.labels as Record<string, unknown>)) {
        labels[k] = String(v);
        order.push(k);
      }
    } else {
      for (const [k, v] of Object.entries(o)) {
        if (typeof v === 'string' && k !== 'name' && k !== 'title') {
          labels[k] = v;
          order.push(k);
        }
      }
    }
  }
  return { labels, order, formName };
}

function valueToString(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) return v.map(valueToString).filter(Boolean).join(', ');
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** Every submitted field (ordered as on the form), labelled with the labels at submission time. */
export function submissionFields(data: Json, snapshot: Json): SubmissionField[] {
  const d = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
  const fieldsObj = d.fields && typeof d.fields === 'object' && !Array.isArray(d.fields) ? (d.fields as Record<string, unknown>) : d;
  const { labels, order } = snapshotLabels(snapshot);
  const keys = [...order.filter((k) => k in fieldsObj), ...Object.keys(fieldsObj).filter((k) => !order.includes(k))];
  return keys
    .filter((k) => !HIDDEN_KEYS.has(k))
    .map((k) => ({ id: k, label: labels[k] ?? humanize(k), value: valueToString(fieldsObj[k]) }))
    .filter((f) => f.value !== '');
}

/** Storage paths of uploaded files (private 'submissions' bucket). */
export function submissionFiles(data: Json): string[] {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const files = d.files;
  if (!Array.isArray(files)) return [];
  return files
    .map((f) => (typeof f === 'string' ? f : f && typeof f === 'object' && typeof (f as { path?: unknown }).path === 'string' ? (f as { path: string }).path : null))
    .filter((f): f is string => !!f);
}

export const isAnonymizedData = (data: Json) => !!(data && typeof data === 'object' && (data as Record<string, unknown>).anonymized === true);
