import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { appUrl } from '@/lib/env';
import { sendSystemEmail } from '@/lib/email/system';

/**
 * Generates a Supabase one-time link (verified at /admin/auth/confirm) and emails it
 * through our own email pipeline, so delivery appears in email history.
 * Returns the link so an administrator can copy it if email isn't configured yet.
 */
export async function sendAccountEmail(kind: 'invite' | 'recovery', email: string, invitedBy?: string | null) {
  const admin = createAdminClient();
  let type: 'invite' | 'magiclink' | 'recovery' = kind;
  let { data, error } = await admin.auth.admin.generateLink({ type, email, options: { redirectTo: `${appUrl()}/admin` } });
  if (error && kind === 'invite') {
    // The person already has a login (e.g. re-invited after removal): send a sign-in link instead.
    type = 'magiclink';
    ({ data, error } = await admin.auth.admin.generateLink({ type, email, options: { redirectTo: `${appUrl()}/admin` } }));
  }
  if (error || !data?.properties?.hashed_token) throw new Error(error?.message ?? 'Could not create link');
  const link = `${appUrl()}/admin/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=${type}`;

  const result = await sendSystemEmail(
    kind === 'invite'
      ? {
          to: email,
          kind: 'invitation',
          createdBy: invitedBy ?? null,
          subject: 'You’re invited to Garrett Webb Solutions',
          heading: 'You’ve been invited',
          paragraphs: [
            'You’ve been invited to the Garrett Webb Solutions business platform, where the team manages the website, leads, and customer emails.',
            'Use the button below to accept. You can then sign in with Google using this email address, or set a password.',
            'This link can be used once and expires in 24 hours. If it expires, ask for a new invitation.',
          ],
          button: { label: 'Accept invitation', href: link },
        }
      : {
          to: email,
          kind: 'manual',
          subject: 'Reset your Garrett Webb Solutions password',
          heading: 'Reset your password',
          paragraphs: ['Use the button below to choose a new password. If you didn’t ask for this, you can ignore this email.', 'This link can be used once and expires soon.'],
          button: { label: 'Choose a new password', href: link },
        },
  );
  return { link, emailed: result.ok, emailError: result.ok ? undefined : result.error };
}
