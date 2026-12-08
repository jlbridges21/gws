/**
 * Merge-field registry (pure; shared by the browser editor, validation and the server renderer).
 *
 * Tokens look like {{contact.first_name}}. Which fields are available depends on the
 * context the email is sent in:
 *   - automation_form      customer email from an automation triggered by a website form
 *   - automation           customer email from a stage-triggered or manual automation
 *   - internal_notification team notification about a new form submission
 *   - system               one-off operational emails (no merge fields)
 */

export type MergeContextKind = 'automation_form' | 'automation' | 'internal_notification' | 'system';

export type MergeFieldDef = {
  key: string;
  label: string;
  group: 'Contact' | 'Opportunity' | 'Business' | 'Submission' | 'Links';
  sample: string;
  contexts: MergeContextKind[];
  /** Value is a URL (only safe inside links/buttons, still allowed as text). */
  url?: boolean;
};

const CUSTOMER: MergeContextKind[] = ['automation_form', 'automation', 'internal_notification'];
const FORM: MergeContextKind[] = ['automation_form', 'internal_notification'];

export const MERGE_FIELDS: MergeFieldDef[] = [
  { key: 'contact.name', label: 'Full name', group: 'Contact', sample: 'Jordan Smith', contexts: CUSTOMER },
  { key: 'contact.first_name', label: 'First name', group: 'Contact', sample: 'Jordan', contexts: CUSTOMER },
  { key: 'contact.last_name', label: 'Last name', group: 'Contact', sample: 'Smith', contexts: CUSTOMER },
  { key: 'contact.email', label: 'Email', group: 'Contact', sample: 'jordan@example.com', contexts: CUSTOMER },
  { key: 'contact.phone', label: 'Phone', group: 'Contact', sample: '662.555.0142', contexts: CUSTOMER },
  { key: 'contact.address', label: 'Address', group: 'Contact', sample: '123 Main St, Tupelo, MS', contexts: CUSTOMER },
  { key: 'opportunity.name', label: 'Opportunity name', group: 'Opportunity', sample: 'Jordan Smith — House Washing', contexts: CUSTOMER },
  { key: 'opportunity.value', label: 'Opportunity value', group: 'Opportunity', sample: '$450', contexts: CUSTOMER },
  { key: 'opportunity.stage', label: 'Pipeline stage', group: 'Opportunity', sample: 'New Lead', contexts: CUSTOMER },
  { key: 'business.name', label: 'Business name', group: 'Business', sample: 'Garrett Webb Solutions', contexts: ['automation_form', 'automation', 'internal_notification', 'system'] },
  { key: 'business.phone', label: 'Business phone', group: 'Business', sample: '662.584.6019', contexts: ['automation_form', 'automation', 'internal_notification', 'system'] },
  { key: 'business.phone_digits', label: 'Business phone (digits, for call links)', group: 'Business', sample: '6625846019', contexts: ['automation_form', 'automation', 'internal_notification', 'system'] },
  { key: 'business.email', label: 'Business email', group: 'Business', sample: 'info@garrettwebbsolutions.com', contexts: ['automation_form', 'automation', 'internal_notification', 'system'] },
  { key: 'business.website', label: 'Website address', group: 'Business', sample: 'https://garrettwebbsolutions.com', contexts: ['automation_form', 'automation', 'internal_notification', 'system'], url: true },
  { key: 'business.review_url', label: 'Google review link', group: 'Business', sample: 'https://g.page/r/your-business/review', contexts: ['automation_form', 'automation', 'internal_notification', 'system'], url: true },
  { key: 'submission.service', label: 'Requested service', group: 'Submission', sample: 'House Washing', contexts: FORM },
  { key: 'submission.address', label: 'Property address', group: 'Submission', sample: '123 Main St, Tupelo, MS', contexts: FORM },
  { key: 'submission.message', label: 'Message', group: 'Submission', sample: 'Can you also clean the driveway?', contexts: FORM },
  { key: 'submission.created_at', label: 'Submitted at', group: 'Submission', sample: 'Dec 8, 2026 9:14 AM', contexts: FORM },
  { key: 'submission.source_page', label: 'Page submitted from', group: 'Submission', sample: '/free-quote', contexts: FORM },
  { key: 'links.lead_url', label: 'Link to the lead (team only)', group: 'Links', sample: 'https://app.garrettwebbsolutions.com/admin/opportunities/…', contexts: ['internal_notification'], url: true },
  { key: 'links.unsubscribe_url', label: 'Unsubscribe link', group: 'Links', sample: 'https://garrettwebbsolutions.com/email/unsubscribe/…', contexts: ['automation_form', 'automation'], url: true },
];

export const MERGE_FIELD_MAP = new Map(MERGE_FIELDS.map((f) => [f.key, f]));

export const TOKEN_RE = /\{\{\s*([a-zA-Z_]+(?:\.[a-zA-Z_]+)?)\s*\}\}/g;

export function fieldsForContext(ctx: MergeContextKind) {
  return MERGE_FIELDS.filter((f) => f.contexts.includes(ctx));
}

export const CONTEXT_LABEL: Record<MergeContextKind, string> = {
  automation_form: 'customer emails sent after a website form',
  automation: 'customer emails from this kind of automation',
  internal_notification: 'team notifications',
  system: 'system emails',
};

export type TokenIssue = { token: string; message: string };

/** Validate every {{token}} in a string: unknown or unavailable fields and stray braces are errors. */
export function validateTokens(text: string, ctx: MergeContextKind): TokenIssue[] {
  const issues: TokenIssue[] = [];
  const seen = new Set<string>();
  for (const m of text.matchAll(TOKEN_RE)) {
    const key = m[1];
    if (seen.has(key)) continue;
    seen.add(key);
    const def = MERGE_FIELD_MAP.get(key);
    if (!def) issues.push({ token: m[0], message: `“${m[0]}” isn’t a known field.` });
    else if (!def.contexts.includes(ctx)) issues.push({ token: m[0], message: `“${m[0]}” isn’t available in ${CONTEXT_LABEL[ctx]}.` });
  }
  // Leftover braces that don't form a valid token (e.g. "{{contact.name}" or "{{ }}")
  const stripped = text.replace(TOKEN_RE, '');
  if (/\{\{|\}\}/.test(stripped)) issues.push({ token: '{{', message: 'There is an incomplete field (check for missing or extra braces).' });
  return issues;
}

export function sampleValues(ctx: MergeContextKind): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fieldsForContext(ctx)) out[f.key] = f.sample;
  return out;
}
