'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import {
  BarChart3, Check, ChevronDown, Copy, KeyRound, Mail, MessageSquare, Megaphone, Send, ShieldCheck, Smartphone, Star, Webhook,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { SecretName, SecretStatus } from '@/lib/integrations/secrets';
import {
  generateWebhookSecret, removeSecretAction, saveGrowthSettings, saveIntegration, saveSecretAction, testIntegration,
} from './actions';

type Status = 'connected' | 'attention' | 'off';
const ICONS = { mail: Mail, shield: ShieldCheck, star: Star, chart: BarChart3, ads: Megaphone, chat: MessageSquare, sms: Smartphone, webhook: Webhook } as const;

export function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mb-3 text-sm text-slate-500">{description}</p>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Pill({ status, text }: { status: Status; text: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset',
      status === 'connected' && 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
      status === 'attention' && 'bg-amber-50 text-amber-800 ring-amber-600/20',
      status === 'off' && 'bg-slate-50 text-slate-500 ring-slate-400/20')}>
      <span className={cn('size-1.5 rounded-full', status === 'connected' ? 'bg-emerald-500' : status === 'attention' ? 'bg-amber-500' : 'bg-slate-300')} />
      {text}
    </span>
  );
}

export function IntegrationCard({ icon, title, summary, status, statusText, children, defaultOpen }: {
  icon: keyof typeof ICONS; title: string; summary: string; status: Status; statusText: string; children: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const Icon = ICONS[icon];
  return (
    <div className="rounded-lg border bg-white">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><Icon className="size-[18px]" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{title}</span>
          <span className="block truncate text-xs text-slate-500">{summary}</span>
        </span>
        <Pill status={status} text={statusText} />
        <ChevronDown className={cn('size-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="border-t px-4 py-4">{children}</div>}
    </div>
  );
}

function useAction() {
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) { toast.success(r.message ?? 'Saved'); after?.(); } else toast.error(r.error ?? 'Something went wrong');
    });
  return { busy, run };
}

function CopyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-slate-500">{label}</Label>
      <div className="flex gap-2">
        <Input readOnly value={value} className="h-8 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
        <Button type="button" variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(value); toast.success('Copied'); }}><Copy /> Copy</Button>
      </div>
    </div>
  );
}

/** Paste-once secret: shows where the value comes from, never the value itself. */
function SecretField({ name, label, status, placeholder, help, type = 'password' }: { name: SecretName; label: string; status: SecretStatus; placeholder?: string; help?: React.ReactNode; type?: 'password' | 'url' }) {
  const [value, setValue] = useState('');
  const { busy, run } = useAction();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={name}>{label}</Label>
        {status.source === 'env' && <span className="text-xs text-slate-500">Set in Vercel ({status.hint})</span>}
        {status.source === 'saved' && <span className="flex items-center gap-1 text-xs text-emerald-700"><KeyRound className="size-3" /> Saved ({status.hint})</span>}
      </div>
      {status.source !== 'env' && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run(() => saveSecretAction(name, value), () => setValue('')); }}>
          <Input id={name} type={type === 'url' ? 'url' : 'password'} autoComplete="off" spellCheck={false} placeholder={status.source === 'saved' ? 'Paste a new value to replace it' : placeholder} value={value} onChange={(e) => setValue(e.target.value)} className="h-9" />
          <Button type="submit" size="sm" className="h-9" disabled={busy || !value.trim()}>Save</Button>
          {status.source === 'saved' && <Button type="button" size="sm" variant="ghost" className="h-9" disabled={busy} onClick={() => { if (confirm('Remove this saved value? The connection will stop working.')) run(() => removeSecretAction(name)); }}>Remove</Button>}
        </form>
      )}
      {help && <p className="text-xs text-slate-500">{help}</p>}
    </div>
  );
}

function Step({ done, title, children }: { done: boolean; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className={cn('mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold', done ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-500')}>{done ? <Check className="size-3.5" /> : '•'}</span>
      <div className="min-w-0 flex-1 space-y-2 pb-1">
        <p className={cn('text-sm font-medium', done && 'text-slate-500')}>{title}</p>
        {children}
      </div>
    </li>
  );
}

export function EmailSetupCard(p: {
  apiKey: SecretStatus; webhookSecret: SecretStatus; senderEmail: string | null; sendingEnabled: boolean;
  domain: { state: string; detail: string }; mode: string; webhookUrl: string; memberEmail: string;
}) {
  const { busy, run } = useAction();
  const steps = [p.apiKey.source !== 'none', !!p.senderEmail, p.domain.state === 'verified', p.webhookSecret.source !== 'none', p.sendingEnabled];
  const doneCount = steps.filter(Boolean).length;
  const status: Status = doneCount === steps.length ? 'connected' : doneCount === 0 ? 'off' : 'attention';
  return (
    <IntegrationCard icon="mail" title="Email delivery (Resend)" summary="Sends lead notifications, confirmations, follow-ups and invitations." status={status}
      statusText={status === 'connected' ? 'Sending email' : `${doneCount} of ${steps.length} steps done`} defaultOpen={status !== 'connected'}>
      <ol className="space-y-4">
        <Step done={steps[0]} title="1. Connect your Resend account">
          <p className="text-xs text-slate-500">Free for 3,000 emails/month. At <a className="underline" href="https://resend.com/api-keys" target="_blank" rel="noreferrer">resend.com → API Keys</a>, create a key with “Full access” and paste it here.</p>
          <SecretField name="RESEND_API_KEY" label="API key" status={p.apiKey} placeholder="re_..." />
        </Step>
        <Step done={steps[1]} title="2. Choose the address emails come from">
          <p className="text-xs text-slate-500">{p.senderEmail ? <>Sending as <b>{p.senderEmail}</b>.</> : 'No sender address yet.'} <Link className="text-[#203056] underline" href="/admin/settings/email">Set sender name, address and reply-to →</Link></p>
        </Step>
        <Step done={steps[2]} title="3. Verify your domain">
          <p className="text-xs text-slate-500">{p.domain.detail} In <a className="underline" href="https://resend.com/domains" target="_blank" rel="noreferrer">Resend → Domains</a> add garrettwebbsolutions.com and copy the 3 records it shows into your DNS (Hostinger). They only touch the <code>send</code> and <code>resend._domainkey</code> names, so your existing email keeps working.</p>
        </Step>
        <Step done={steps[3]} title="4. Get delivery updates (delivered, bounced)">
          <p className="text-xs text-slate-500">In <a className="underline" href="https://resend.com/webhooks" target="_blank" rel="noreferrer">Resend → Webhooks</a>, add this address with all email events, then paste the signing secret below.</p>
          <CopyField label="Webhook address" value={p.webhookUrl} />
          <SecretField name="RESEND_WEBHOOK_SECRET" label="Signing secret" status={p.webhookSecret} placeholder="whsec_..." />
        </Step>
        <Step done={steps[4]} title="5. Turn on sending">
          <p className="text-xs text-slate-500">{p.sendingEnabled ? 'Sending is on.' : 'Sending is off — emails are recorded but not sent.'} <Link className="text-[#203056] underline" href="/admin/settings/email">Open email settings →</Link>{p.mode !== 'live' && <> This environment is in <b>{p.mode}</b> mode, so only team members receive email.</>}</p>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => testIntegration('email'))}><Send /> Send a test to {p.memberEmail}</Button>
        </Step>
      </ol>
    </IntegrationCard>
  );
}

export function ReviewsCard({ reviewUrl, shortLink }: { reviewUrl: string; shortLink: string }) {
  const [url, setUrl] = useState(reviewUrl);
  const { busy, run } = useAction();
  return (
    <IntegrationCard icon="star" title="Google reviews" summary="One link for review requests, business cards, truck wraps and texts." status={reviewUrl ? 'connected' : 'off'} statusText={reviewUrl ? 'Review link set' : 'Not set'} defaultOpen={!reviewUrl}>
      <div className="space-y-4">
        <p className="text-sm text-slate-600">In your <a className="underline" href="https://business.google.com" target="_blank" rel="noreferrer">Google Business Profile</a>, click <b>Ask for reviews</b> and copy the link.</p>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run(() => saveGrowthSettings({ googleReviewUrl: url })); }}>
          <Input aria-label="Google review link" placeholder="https://g.page/r/.../review" value={url} onChange={(e) => setUrl(e.target.value)} className="h-9" />
          <Button size="sm" className="h-9" disabled={busy}>Save</Button>
        </form>
        <CopyField label="Your short review link (share anywhere — it forwards to Google)" value={shortLink} />
        <p className="text-xs text-slate-500">Used by the <Link className="underline" href="/admin/automations">Google review request</Link> automation and the <code>{'{{business.review_url}}'}</code> email field.</p>
      </div>
    </IntegrationCard>
  );
}

function ConnectorForm({ ikey, enabled, fields, children }: { ikey: 'google_ads' | 'meta_pixel' | 'lead_alerts' | 'twilio' | 'lead_webhook'; enabled: boolean; fields: { name: string; label: string; value: string; placeholder?: string; help?: string; select?: { value: string; label: string }[] }[]; children?: React.ReactNode }) {
  const [on, setOn] = useState(enabled);
  const [vals, setVals] = useState(Object.fromEntries(fields.map((f) => [f.name, f.value])));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, start] = useTransition();
  const save = () => start(async () => {
    const config: Record<string, unknown> = { ...vals };
    if ('alertNumbers' in config) config.alertNumbers = String(config.alertNumbers).split(/[,\n]/).map((s) => s.trim().replace(/[^\d+]/g, '')).filter(Boolean);
    const r = await saveIntegration(ikey, { enabled: on, config });
    if (r.ok) { setErrors({}); toast.success('Saved'); } else { setErrors(r.fieldErrors ?? {}); toast.error(r.error); }
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
      {fields.map((f) => (
        <div key={f.name} className="space-y-1.5">
          <Label htmlFor={`${ikey}-${f.name}`}>{f.label}</Label>
          {f.select ? (
            <select id={`${ikey}-${f.name}`} value={vals[f.name]} onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })} className="h-9 w-full rounded-lg border border-input bg-white px-2 text-sm">
              {f.select.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : (
            <Input id={`${ikey}-${f.name}`} value={vals[f.name]} placeholder={f.placeholder} onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })} aria-invalid={!!errors[f.name]} className="h-9" />
          )}
          {errors[f.name] ? <p className="text-xs text-red-600">{errors[f.name]}</p> : f.help ? <p className="text-xs text-slate-500">{f.help}</p> : null}
        </div>
      ))}
      {children}
      <div className="flex items-center justify-between gap-3 border-t pt-4">
        <label className="flex items-center gap-2 text-sm"><Switch checked={on} onCheckedChange={setOn} /> {on ? 'On' : 'Off'}</label>
        <Button type="submit" size="sm" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
      </div>
    </form>
  );
}

export function GoogleAdsCard({ enabled, config }: { enabled: boolean; config: { conversionId?: string; leadLabel?: string; callLabel?: string } }) {
  const connected = enabled && !!config.conversionId;
  return (
    <IntegrationCard icon="ads" title="Google Ads conversion tracking" summary="Tells Google Ads which clicks turned into quote requests and calls." status={connected ? 'connected' : 'off'} statusText={connected ? `Tracking ${config.conversionId}` : 'Not connected'}>
      <p className="mb-4 text-xs text-slate-500">Your old site had Google Ads tag AW-16952900700. In Google Ads → Goals → Conversions, create a “Submit lead form” conversion (and optionally “Phone call from website”), then copy the IDs from “Use Google tag”. Only loads on the live website.</p>
      <ConnectorForm ikey="google_ads" enabled={enabled} fields={[
        { name: 'conversionId', label: 'Conversion ID', value: config.conversionId ?? '', placeholder: 'AW-1234567890' },
        { name: 'leadLabel', label: 'Lead form conversion label', value: config.leadLabel ?? '', placeholder: 'AbC-dEfGhIjK' },
        { name: 'callLabel', label: 'Phone call conversion label (optional)', value: config.callLabel ?? '', placeholder: 'XyZ-123' },
      ]} />
    </IntegrationCard>
  );
}

export function MetaPixelCard({ enabled, config }: { enabled: boolean; config: { pixelId?: string } }) {
  const connected = enabled && !!config.pixelId;
  return (
    <IntegrationCard icon="ads" title="Meta (Facebook & Instagram) Pixel" summary="Measure and retarget Facebook/Instagram ad visitors; reports quote requests as leads." status={connected ? 'connected' : 'off'} statusText={connected ? 'Tracking' : 'Not connected'}>
      <p className="mb-4 text-xs text-slate-500">Find it in Meta Events Manager → Data sources. Only loads on the live website — never on this platform or previews.</p>
      <ConnectorForm ikey="meta_pixel" enabled={enabled} fields={[{ name: 'pixelId', label: 'Pixel ID', value: config.pixelId ?? '', placeholder: '123456789012345' }]} />
    </IntegrationCard>
  );
}

export function ChatAlertsCard({ enabled, kind, url }: { enabled: boolean; kind: string; url: SecretStatus }) {
  const { busy, run } = useAction();
  const connected = enabled && url.source !== 'none';
  return (
    <IntegrationCard icon="chat" title="Team chat alerts" summary="Post every new lead to Slack, Google Chat, Discord or Teams instantly." status={connected ? 'connected' : 'off'} statusText={connected ? 'Posting new leads' : 'Not connected'}>
      <div className="space-y-4">
        <p className="text-xs text-slate-500">Create an “incoming webhook” in your chat app (Slack: Apps → Incoming Webhooks; Google Chat: space → Apps & integrations → Webhooks; Discord: channel → Integrations → Webhooks) and paste its address.</p>
        <SecretField name="LEAD_ALERT_WEBHOOK_URL" label="Webhook address" status={url} type="url" placeholder="https://hooks.slack.com/services/..." />
        <ConnectorForm ikey="lead_alerts" enabled={enabled} fields={[{ name: 'kind', label: 'Chat app', value: kind, select: [{ value: 'slack', label: 'Slack' }, { value: 'google_chat', label: 'Google Chat' }, { value: 'discord', label: 'Discord' }, { value: 'teams', label: 'Microsoft Teams' }] }]} />
        <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => testIntegration('chat'))}><Send /> Send a test alert</Button>
      </div>
    </IntegrationCard>
  );
}

export function TwilioCard({ enabled, config, token }: { enabled: boolean; config: { accountSid?: string; fromNumber?: string; alertNumbers?: string[] }; token: SecretStatus }) {
  const { busy, run } = useAction();
  const [testTo, setTestTo] = useState(config.alertNumbers?.[0] ?? '');
  const connected = enabled && token.source !== 'none' && !!config.accountSid && !!config.fromNumber && (config.alertNumbers?.length ?? 0) > 0;
  return (
    <IntegrationCard icon="sms" title="Text message lead alerts (Twilio)" summary="Text the founders the moment a lead comes in — name, service, phone and a link." status={connected ? 'connected' : 'off'} statusText={connected ? `Texting ${config.alertNumbers?.length} number(s)` : 'Not connected'}>
      <div className="space-y-4">
        <p className="text-xs text-slate-500">Twilio is pay-as-you-go (about a penny per text). At <a className="underline" href="https://console.twilio.com" target="_blank" rel="noreferrer">console.twilio.com</a>, buy a local number and complete A2P 10DLC registration, then copy your Account SID and Auth Token. Alerts go only to your team’s numbers — never to customers.</p>
        <SecretField name="TWILIO_AUTH_TOKEN" label="Auth token" status={token} placeholder="32-character token" />
        <ConnectorForm ikey="twilio" enabled={enabled} fields={[
          { name: 'accountSid', label: 'Account SID', value: config.accountSid ?? '', placeholder: 'AC…' },
          { name: 'fromNumber', label: 'Your Twilio number', value: config.fromNumber ?? '', placeholder: '+16625550000' },
          { name: 'alertNumbers', label: 'Send alerts to (team cell phones, comma-separated)', value: (config.alertNumbers ?? []).join(', '), placeholder: '+16625551111, +16625552222' },
        ]} />
        <div className="flex gap-2">
          <Input aria-label="Test phone number" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="+16625551111" className="h-8 max-w-48" />
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => testIntegration('sms', testTo))}><Send /> Send a test text</Button>
        </div>
      </div>
    </IntegrationCard>
  );
}

export function WebhookCard({ enabled, url, signing }: { enabled: boolean; url: SecretStatus; signing: SecretStatus }) {
  const { busy, run } = useAction();
  const [fresh, setFresh] = useState<string | null>(null);
  const connected = enabled && url.source !== 'none';
  return (
    <IntegrationCard icon="webhook" title="Zapier / Make (send leads anywhere)" summary="Every new lead is sent to your Zap or Make scenario as soon as it arrives." status={connected ? 'connected' : 'off'} statusText={connected ? 'Sending new leads' : 'Not connected'}>
      <div className="space-y-4">
        <p className="text-xs text-slate-500">In Zapier choose the trigger <b>Webhooks by Zapier → Catch Hook</b> (in Make: <b>Custom webhook</b>), copy its address and paste it below. Then add any action — add a row to Google Sheets, create a QuickBooks customer, add to Jobber, and so on.</p>
        <SecretField name="LEAD_WEBHOOK_URL" label="Webhook address" status={url} type="url" placeholder="https://hooks.zapier.com/hooks/catch/..." />
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Signature (optional, for developers)</p>
          <p className="text-xs text-slate-500">{signing.source !== 'none' ? `Requests include an X-GWS-Signature header (HMAC-SHA256). Secret saved (${signing.hint}).` : 'Add a signing secret so a receiving system can confirm requests really came from you.'}</p>
          {fresh && <CopyField label="New signing secret — copy it now, it won’t be shown again" value={fresh} />}
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(async () => { const r = await generateWebhookSecret(); if (r.ok && r.data) setFresh(r.data.secret); return r; })}>{signing.source === 'none' ? 'Create signing secret' : 'Replace signing secret'}</Button>
        </div>
        <ConnectorForm ikey="lead_webhook" enabled={enabled} fields={[]} />
        <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => testIntegration('webhook'))}><Send /> Send a sample lead</Button>
      </div>
    </IntegrationCard>
  );
}
