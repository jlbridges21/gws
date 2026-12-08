import type { EmailContent } from './compose';
import type { MergeContextKind } from './merge-fields';
import { validateTemplate } from './template';

/** Number of blocking issues in a draft (used to disable save buttons; messages are shown by the editor). */
export function checkLocal(c: EmailContent, kind: MergeContextKind): number {
  let n = validateTemplate({ subject: c.subject, preheader: c.preheader, doc: c.doc }, kind).length;
  if (c.replyTo && !/^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(c.replyTo.trim())) n++;
  return n;
}
