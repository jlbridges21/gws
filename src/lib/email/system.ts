import 'server-only';

/**
 * CONTRACT (implemented by the email subsystem):
 * Sends a one-off operational email (team invitations, password resets, test emails)
 * through the same delivery path, delivery-mode restrictions (live/sandbox/log) and
 * immutable snapshot logging as every other email.
 */
export type SystemEmailInput = {
  to: string;
  subject: string;
  heading?: string;
  paragraphs: string[];
  button?: { label: string; href: string };
  /** kind recorded on the email job; defaults to 'manual' */
  kind?: 'invitation' | 'manual' | 'test';
  createdBy?: string | null;
};

export type SystemEmailResult = { ok: true; jobId: string; status: string } | { ok: false; error: string };

export async function sendSystemEmail(input: SystemEmailInput): Promise<SystemEmailResult> {
  const { sendSystemEmailImpl } = await import('./system-impl');
  return sendSystemEmailImpl(input);
}
