-- Email subsystem: provider "email.suppressed" events and failure reasons.
-- Replaces apply_email_event (same signature; idempotent & order-safe as before) so that:
--   * email.suppressed (the provider refused to deliver to a suppressed address) marks the job 'suppressed'
--     and adds an 'all' suppression locally, so we stop trying;
--   * failure/bounce reasons from the payload are recorded in status_reason for the delivery history.
create or replace function public.apply_email_event(p_event_id text, p_type text, p_provider_id text, p_occurred timestamptz, p_payload jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare j public.email_jobs; rank_new int; rank_old int; new_status text; em text; reason text;
begin
  insert into public.email_delivery_events (provider_event_id, event_type, provider_message_id, occurred_at, payload)
  values (p_event_id, p_type, p_provider_id, p_occurred, p_payload) on conflict (provider_event_id) do nothing;
  if not found then return 'duplicate'; end if;
  select * into j from public.email_jobs where provider_message_id = p_provider_id for update;
  if j.id is null then return 'unknown_message'; end if;
  update public.email_delivery_events set job_id = j.id where provider_event_id = p_event_id;
  new_status := case p_type
    when 'email.sent' then 'sent' when 'email.delivered' then 'delivered' when 'email.bounced' then 'bounced'
    when 'email.complained' then 'complained' when 'email.failed' then 'failed' when 'email.suppressed' then 'suppressed' else null end;
  if new_status is null then return 'ignored'; end if;
  reason := left(coalesce(p_payload #>> '{data,bounce,message}', p_payload #>> '{data,failed,reason}', p_payload #>> '{data,suppressed,message}',
    case new_status when 'suppressed' then 'The email provider did not deliver to this address because it previously bounced or complained.' end), 500);
  rank_new := case new_status when 'sent' then 1 when 'delivered' then 2 when 'failed' then 3 when 'bounced' then 3 when 'suppressed' then 3 when 'complained' then 4 end;
  rank_old := case j.status when 'sent' then 1 when 'unconfirmed' then 1 when 'processing' then 0 when 'delivered' then 2
    when 'failed' then 3 when 'bounced' then 3 when 'complained' then 4 else 0 end;
  if rank_new > rank_old then
    update public.email_jobs set status = new_status,
      delivered_at = case when new_status = 'delivered' then coalesce(p_occurred, now()) else delivered_at end,
      sent_at = coalesce(sent_at, case when new_status in ('sent','delivered') then coalesce(p_occurred, now()) end),
      status_reason = case when new_status in ('failed','bounced','suppressed','complained') then coalesce(reason, status_reason) else status_reason end,
      last_error = case when new_status = 'failed' then coalesce(reason, last_error) else last_error end,
      locked_until = null
    where id = j.id;
    perform public.log_activity('email.' || new_status, format('Email to %s %s', j.to_email, new_status), 'email_job', j.id, j.contact_id, j.opportunity_id);
  end if;
  em := lower(j.to_email);
  if new_status = 'bounced' and coalesce(p_payload #>> '{data,bounce,type}', 'Permanent') ilike 'permanent%' then
    insert into public.email_suppressions (email_normalized, scope, reason, contact_id, note)
    values (em, 'all', 'bounce', j.contact_id, 'Hard bounce reported by email provider') on conflict do nothing;
  elsif new_status = 'complained' then
    insert into public.email_suppressions (email_normalized, scope, reason, contact_id, note)
    values (em, 'all', 'complaint', j.contact_id, 'Recipient marked an email as spam') on conflict do nothing;
  elsif new_status = 'suppressed' then
    insert into public.email_suppressions (email_normalized, scope, reason, contact_id, note)
    values (em, 'all', 'bounce', j.contact_id, 'Email provider reported this address as suppressed') on conflict do nothing;
  end if;
  return 'applied';
end $$;

revoke execute on function public.apply_email_event(text, text, text, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.apply_email_event(text, text, text, timestamptz, jsonb) to service_role;
