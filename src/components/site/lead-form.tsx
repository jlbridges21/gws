'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FormDefinition, FormField } from '@/content/schema';
import type { SubmitPayload, SubmitResponse } from '@/lib/forms/contract';

const MAX_FILES = 10;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;

type Values = Record<string, string | string[]>;
type Status = 'idle' | 'submitting' | 'success' | 'error';

type TurnstileApi = {
  render: (el: HTMLElement, opts: { sitekey: string; callback: (t: string) => void; 'expired-callback'?: () => void; 'error-callback'?: () => void }) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let turnstileLoader: Promise<void> | null = null;
function loadTurnstile(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (!turnstileLoader) {
    turnstileLoader = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = TURNSTILE_SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Turnstile failed to load'));
      document.head.appendChild(s);
    });
  }
  return turnstileLoader;
}

function initialValues(fields: FormField[]): Values {
  const v: Values = {};
  for (const f of fields) v[f.id] = f.type === 'checkboxes' || f.type === 'multiselect' ? [] : '';
  return v;
}

function validate(fields: FormField[], values: Values, files: File[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    if (f.type === 'file') {
      if (f.required && files.length === 0) errors[f.id] = 'Please add at least one file.';
      continue;
    }
    const v = values[f.id];
    const empty = Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim();
    if (f.required && empty) {
      errors[f.id] = `Please enter your ${f.label.replace(/\?$/, '').toLowerCase()}.`;
      continue;
    }
    if (!empty && f.type === 'email' && !EMAIL_RE.test(String(v).trim())) errors[f.id] = 'Please enter a valid email address, like name@example.com.';
    if (!empty && f.type === 'tel' && String(v).replace(/\D/g, '').length < 10) errors[f.id] = 'Please enter a 10-digit phone number.';
  }
  return errors;
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

type Props = {
  formKey: string;
  form: FormDefinition;
  mode: 'live' | 'preview';
  /** 'wide' = the long single-column contact form. */
  variant?: 'compact' | 'wide';
};

export function LeadForm({ formKey, form, mode, variant = 'compact' }: Props) {
  const fields = form.fields.filter((f) => f.enabled);
  const uid = useId();
  const [values, setValues] = useState<Values>(() => initialValues(fields));
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const idempotencyKey = useRef<string | null>(null);
  const startedAt = useRef<number | null>(null);
  const turnstileEl = useRef<HTMLDivElement>(null);
  const turnstileId = useRef<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const preview = mode === 'preview';

  useEffect(() => {
    idempotencyKey.current = crypto.randomUUID();
    startedAt.current = Date.now();
  }, []);

  useEffect(() => {
    if (!siteKey || preview || !turnstileEl.current) return;
    let cancelled = false;
    loadTurnstile()
      .then(() => {
        if (cancelled || !window.turnstile || !turnstileEl.current || turnstileId.current) return;
        turnstileId.current = window.turnstile.render(turnstileEl.current, {
          sitekey: siteKey,
          callback: (t) => setTurnstileToken(t),
          'expired-callback': () => setTurnstileToken(''),
          'error-callback': () => setTurnstileToken(''),
        });
      })
      .catch(() => {
        /* the server will reject without a token; the user sees the error message */
      });
    return () => {
      cancelled = true;
      if (turnstileId.current && window.turnstile) window.turnstile.remove(turnstileId.current);
      turnstileId.current = null;
    };
  }, [siteKey, preview]);

  const set = useCallback((id: string, v: string | string[]) => {
    setValues((prev) => ({ ...prev, [id]: v }));
    setErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const toggle = (id: string, option: string) => {
    const cur = (values[id] as string[]) ?? [];
    set(id, cur.includes(option) ? cur.filter((o) => o !== option) : [...cur, option]);
  };

  const addFiles = (field: FormField, list: FileList | null) => {
    if (!list) return;
    const max = field.maxFiles ?? MAX_FILES;
    const incoming = Array.from(list);
    const bad = incoming.find((f) => !(f.type.startsWith('image/') || f.type === 'application/pdf'));
    const big = incoming.find((f) => f.size > MAX_FILE_BYTES);
    const next = [...files, ...incoming.filter((f) => (f.type.startsWith('image/') || f.type === 'application/pdf') && f.size <= MAX_FILE_BYTES)].slice(0, max);
    setFiles(next);
    if (bad) setErrors((e) => ({ ...e, [field.id]: 'Only photos (images) and PDF files can be uploaded.' }));
    else if (big) setErrors((e) => ({ ...e, [field.id]: 'Each file must be 10 MB or smaller.' }));
    else if (files.length + incoming.length > max) setErrors((e) => ({ ...e, [field.id]: `You can upload up to ${max} files.` }));
  };

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (preview || status === 'submitting') return;
    const found = validate(fields, values, files);
    setErrors(found);
    if (Object.keys(found).length) {
      setStatus('error');
      setMessage('Please fix the highlighted fields.');
      const first = fields.find((f) => found[f.id]);
      if (first) document.getElementById(`${uid}-${first.id}`)?.focus();
      return;
    }
    if (siteKey && !turnstileToken) {
      setStatus('error');
      setMessage('Please complete the security check and try again.');
      return;
    }
    setStatus('submitting');
    setMessage('');
    const params = new URLSearchParams(window.location.search);
    const utm: SubmitPayload['utm'] = {};
    for (const k of UTM_KEYS) {
      const v = params.get(k);
      if (v) utm[k] = v.slice(0, 200);
    }
    const payloadFields: Record<string, string | string[]> = {};
    for (const f of fields) {
      if (f.type === 'file') continue;
      const v = values[f.id];
      payloadFields[f.id] = Array.isArray(v) ? v : String(v ?? '').trim();
    }
    const payload: SubmitPayload = {
      formKey,
      idempotencyKey: idempotencyKey.current ?? crypto.randomUUID(),
      fields: payloadFields,
      turnstileToken: turnstileToken || undefined,
      website: honeypot,
      sourcePage: window.location.pathname,
      referrer: document.referrer || undefined,
      utm,
      startedAt: startedAt.current ?? undefined,
    };
    const body = new FormData();
    body.append('payload', JSON.stringify(payload));
    for (const f of files) body.append('files', f, f.name);
    try {
      const res = await fetch('/api/forms/submit', { method: 'POST', body });
      const json = (await res.json().catch(() => null)) as SubmitResponse | null;
      if (res.ok && json && json.ok) {
        setStatus('success');
        // Lets analytics (if configured on the live site) count the conversion. No form data is included.
        window.dispatchEvent(new CustomEvent('gws:lead', { detail: { formKey } }));
        setMessage(json.message || form.successMessage);
        return;
      }
      setStatus('error');
      setErrors(json && !json.ok && json.fieldErrors ? json.fieldErrors : {});
      setMessage(json && !json.ok ? json.error : 'Something went wrong. Please try again, or call us.');
    } catch {
      setStatus('error');
      setMessage('We couldn’t reach the server. Check your connection and try again — your details are still here.');
    }
    if (turnstileId.current && window.turnstile) {
      window.turnstile.reset(turnstileId.current);
      setTurnstileToken('');
    }
  }

  if (status === 'success') {
    return (
      <div className="gws-form gws-form-success" role="status" aria-live="polite">
        {message || form.successMessage}
      </div>
    );
  }

  const fieldId = (f: FormField) => `${uid}-${f.id}`;
  const errId = (f: FormField) => `${uid}-${f.id}-error`;
  const aria = (f: FormField) => (errors[f.id] ? { 'aria-invalid': true as const, 'aria-describedby': errId(f) } : {});

  return (
    <form className={variant === 'wide' ? 'gws-form gws-form-wide' : 'gws-form'} onSubmit={onSubmit} noValidate aria-label={form.formName}>
      <div className="gws-form-grid">
        {fields.map((f) => {
          const half = f.width === 'half';
          const label = (
            <>
              {f.label}
              {f.required && <span aria-hidden="true"> *</span>}
            </>
          );
          let control: React.ReactNode;
          switch (f.type) {
            case 'textarea':
              control = <textarea id={fieldId(f)} name={f.id} className="gws-textarea" placeholder={f.placeholder} required={f.required} value={values[f.id] as string} onChange={(e) => set(f.id, e.target.value)} maxLength={5000} {...aria(f)} />;
              break;
            case 'select':
              control = (
                <select id={fieldId(f)} name={f.id} className="gws-select" required={f.required} value={values[f.id] as string} onChange={(e) => set(f.id, e.target.value)} {...aria(f)}>
                  <option value="">{f.placeholder ?? ''}</option>
                  {(f.options ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              );
              break;
            case 'multiselect': {
              const selected = values[f.id] as string[];
              control = (
                <details className="gws-multiselect" id={fieldId(f)} {...aria(f)}>
                  <summary>{selected.length ? selected.join(', ') : (f.placeholder ?? ' ')}</summary>
                  <div role="group" aria-label={f.label}>
                    {(f.options ?? []).map((o) => (
                      <label key={o}>
                        <input type="checkbox" checked={selected.includes(o)} onChange={() => toggle(f.id, o)} />
                        {o}
                      </label>
                    ))}
                  </div>
                </details>
              );
              break;
            }
            case 'checkboxes':
            case 'radio': {
              const selected = values[f.id];
              control = (
                <div className="gws-checks" role="group" aria-labelledby={`${fieldId(f)}-label`}>
                  {(f.options ?? []).map((o) => (
                    <label key={o} className="gws-check">
                      {f.type === 'radio' ? (
                        <input type="radio" name={f.id} checked={selected === o} onChange={() => set(f.id, o)} />
                      ) : (
                        <input type="checkbox" name={f.id} checked={(selected as string[]).includes(o)} onChange={() => toggle(f.id, o)} />
                      )}
                      {o}
                    </label>
                  ))}
                </div>
              );
              break;
            }
            case 'file':
              control = (
                <>
                  <label className="gws-file" htmlFor={fieldId(f)}>
                    <input id={fieldId(f)} type="file" multiple accept={f.accept ?? 'image/*,application/pdf'} onChange={(e) => { addFiles(f, e.target.files); e.target.value = ''; }} {...aria(f)} />
                    <span className="gws-file-icon" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 16V8m0 0-3 3m3-3 3 3M20 16.6A4.5 4.5 0 0 0 17.5 8h-1.3A7 7 0 1 0 4 14.9" /></svg>
                    </span>
                    <span className="gws-file-title" style={{ display: 'block' }}>{f.placeholder ?? 'Add photos'}</span>
                    <span className="gws-file-types" style={{ display: 'block' }}>JPG/JPEG, PNG, GIF, PDF ( max {f.maxFiles ?? MAX_FILES} Files )</span>
                  </label>
                  {files.length > 0 && (
                    <ul className="gws-file-list">
                      {files.map((file, i) => (
                        <li key={file.name + i}>
                          {file.name}
                          <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${file.name}`}>
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {f.help && <p className="gws-help">{f.help}</p>}
                </>
              );
              break;
            case 'email':
              control = (
                <div className="gws-input-icon">
                  <MailIcon />
                  <input id={fieldId(f)} name={f.id} type="email" autoComplete="email" className="gws-input" placeholder={f.placeholder} required={f.required} value={values[f.id] as string} onChange={(e) => set(f.id, e.target.value)} maxLength={254} {...aria(f)} />
                </div>
              );
              break;
            default:
              control = (
                <input
                  id={fieldId(f)}
                  name={f.id}
                  type={f.type === 'tel' ? 'tel' : 'text'}
                  autoComplete={f.id === 'full_name' ? 'name' : f.type === 'tel' ? 'tel' : f.id === 'address' ? 'street-address' : f.id === 'city' ? 'address-level2' : f.id === 'state' ? 'address-level1' : f.id === 'postal_code' ? 'postal-code' : 'on'}
                  className="gws-input"
                  placeholder={f.placeholder}
                  required={f.required}
                  value={values[f.id] as string}
                  onChange={(e) => set(f.id, e.target.value)}
                  maxLength={300}
                  {...aria(f)}
                />
              );
          }
          const labelEl =
            f.type === 'checkboxes' || f.type === 'radio' ? (
              <span id={`${fieldId(f)}-label`} className="gws-label">{label}</span>
            ) : f.type === 'file' ? (
              <span className="gws-label">{label}</span>
            ) : (
              <label className="gws-label" htmlFor={fieldId(f)}>
                {label}
              </label>
            );
          return (
            <div key={f.id} className={half ? 'gws-field gws-field-half' : 'gws-field'}>
              {labelEl}
              {control}
              {errors[f.id] && (
                <p id={errId(f)} className="gws-field-error">
                  {errors[f.id]}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="gws-hp" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
        </label>
      </div>

      {siteKey && !preview && <div ref={turnstileEl} style={{ marginTop: 8 }} />}

      <button type="submit" className="gws-submit" disabled={preview || status === 'submitting'} aria-disabled={preview || status === 'submitting'}>
        {status === 'submitting' ? 'Sending…' : form.submitLabel}
      </button>
      {preview && <p className="gws-preview-note">Preview — submissions are disabled</p>}
      <div aria-live="polite">{status === 'error' && message && <p className="gws-form-msg gws-form-msg-error">{message}</p>}</div>
    </form>
  );
}
