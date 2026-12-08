import type { Metadata } from 'next';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { appUrl, emailMode, env, siteUrl } from '@/lib/env';
import { getIntegrations } from '@/lib/integrations/settings';
import { secretStatus } from '@/lib/integrations/secrets';
import { checkSenderDomain } from '../email/status';
import { IntegrationsForm } from './integrations-form';
import {
  ChatAlertsCard, EmailSetupCard, GoogleAdsCard, IntegrationCard, MetaPixelCard, ReviewsCard, Section, TwilioCard, WebhookCard,
} from './integration-cards';

export const metadata: Metadata = { title: 'Integrations' };
export const dynamic = 'force-dynamic';

export default async function IntegrationsPage() {
  const me = await requireMember();
  const supabase = await createClient();
  const { data: s } = await supabase.from('business_settings').select('ga_measurement_id, gsc_verification, google_review_url, sender_email, email_sending_enabled').single();
  const e = env();
  const [ints, resendKey, resendHook, twilioToken, chatUrl, hookUrl, hookSecret] = await Promise.all([
    getIntegrations(),
    secretStatus('RESEND_API_KEY'), secretStatus('RESEND_WEBHOOK_SECRET'), secretStatus('TWILIO_AUTH_TOKEN'),
    secretStatus('LEAD_ALERT_WEBHOOK_URL'), secretStatus('LEAD_WEBHOOK_URL'), secretStatus('LEAD_WEBHOOK_SIGNING_SECRET'),
  ]);
  const domain = await checkSenderDomain(s?.sender_email ?? null);
  const turnstile = !!(e.NEXT_PUBLIC_TURNSTILE_SITE_KEY && e.TURNSTILE_SECRET_KEY);
  const turnstileTest = e.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.startsWith('1x0000') ?? false;

  return (
    <div className="max-w-4xl space-y-10">
      <p className="text-sm text-slate-500">
        Connect the services you use. Keys you paste here are encrypted and never shown again. A key set in Vercel’s environment
        variables always takes priority. Everything here takes effect immediately.
      </p>

      <Section title="Essentials" description="Needed to run the business on this platform.">
        <EmailSetupCard
          apiKey={resendKey}
          webhookSecret={resendHook}
          senderEmail={s?.sender_email ?? null}
          sendingEnabled={!!s?.email_sending_enabled}
          domain={domain}
          mode={emailMode()}
          webhookUrl={`${appUrl()}/api/webhooks/resend`}
          memberEmail={me.email}
        />
        <IntegrationCard
          icon="shield"
          title="Spam protection (Cloudflare Turnstile)"
          summary="Stops bots from filling out your quote forms."
          status={turnstile && !turnstileTest ? 'connected' : turnstile ? 'attention' : 'off'}
          statusText={turnstile && !turnstileTest ? 'Protecting your forms' : turnstile ? 'Using test keys' : 'Not connected'}
        >
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-600">
            <li>Create a free widget at <a className="text-[#203056] underline" href="https://dash.cloudflare.com/?to=/:account/turnstile" target="_blank" rel="noreferrer">dash.cloudflare.com → Turnstile</a> for garrettwebbsolutions.com.</li>
            <li>In Vercel → Settings → Environment Variables add <code>NEXT_PUBLIC_TURNSTILE_SITE_KEY</code> and <code>TURNSTILE_SECRET_KEY</code>, then redeploy.</li>
          </ol>
          <p className="mt-2 text-xs text-slate-500">These live in Vercel because the site key is built into the website. Without them, forms still use the hidden honeypot and rate limits.</p>
        </IntegrationCard>
      </Section>

      <Section title="Get found & get reviews" description="More 5-star reviews and accurate tracking are the cheapest growth levers for a local service business.">
        <ReviewsCard reviewUrl={s?.google_review_url ?? ''} shortLink={`${siteUrl()}/review`} />
        <IntegrationCard
          icon="chart"
          title="Google Analytics & Search Console"
          summary="See where visitors come from and how you rank on Google."
          status={s?.ga_measurement_id ? 'connected' : 'off'}
          statusText={s?.ga_measurement_id ? `Measuring with ${s.ga_measurement_id}` : 'Not connected'}
        >
          <IntegrationsForm initial={{ gaMeasurementId: s?.ga_measurement_id ?? '', gscVerification: s?.gsc_verification ?? '' }} />
          <p className="mt-4 text-xs text-slate-500">Sitemap to submit in Search Console: <code>{siteUrl()}/sitemap.xml</code>. When connected, quote requests and phone-number taps are reported as conversions.</p>
        </IntegrationCard>
        <GoogleAdsCard enabled={ints.google_ads.enabled} config={ints.google_ads.config} />
        <MetaPixelCard enabled={ints.meta_pixel.enabled} config={ints.meta_pixel.config} />
      </Section>

      <Section title="Speed to lead" description="The first company to call back usually wins the job. Get new leads in front of the team instantly.">
        <ChatAlertsCard enabled={ints.lead_alerts.enabled} kind={ints.lead_alerts.config.kind ?? 'slack'} url={chatUrl} />
        <TwilioCard enabled={ints.twilio.enabled} config={ints.twilio.config} token={twilioToken} />
      </Section>

      <Section title="Connect other tools" description="Send every new lead to Google Sheets, QuickBooks, Jobber, a calendar — anything Zapier or Make supports — without custom code.">
        <WebhookCard enabled={ints.lead_webhook.enabled} url={hookUrl} signing={hookSecret} />
      </Section>
    </div>
  );
}
