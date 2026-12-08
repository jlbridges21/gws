-- Row Level Security & grants.
-- anon: no table access. Only get_live_site / get_public_settings / get_redirect.
-- authenticated: full access to business tables ONLY when is_team_member().
-- service_role: bypasses RLS (server-only key) for lead capture, queue, webhooks.

do $$
declare t text;
begin
  foreach t in array array[
    'team_members','team_invitations','business_settings','website_versions','site_state','website_publications','redirects',
    'media_assets','pipeline_stages','contacts','form_submissions','opportunities','notes','email_templates','email_template_versions',
    'form_notification_settings','form_notification_recipients','automations','automation_versions','automation_enrollments',
    'email_jobs','email_messages','email_delivery_events','email_suppressions','activity_logs','import_batches','import_errors','rate_limits'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- Read/write tables for team members
do $$
declare t text;
begin
  foreach t in array array[
    'redirects','media_assets','pipeline_stages','contacts','opportunities','notes','email_templates',
    'form_notification_settings','form_notification_recipients','automations','email_suppressions','import_batches','import_errors'
  ] loop
    execute format('create policy team_select on public.%I for select to authenticated using (public.is_team_member())', t);
    execute format('create policy team_insert on public.%I for insert to authenticated with check (public.is_team_member())', t);
    execute format('create policy team_update on public.%I for update to authenticated using (public.is_team_member()) with check (public.is_team_member())', t);
  end loop;
end $$;

-- Deletes allowed only where history is not destroyed
create policy team_delete on public.redirects for delete to authenticated using (public.is_team_member());
create policy team_delete on public.form_notification_recipients for delete to authenticated using (public.is_team_member());
create policy team_delete on public.email_suppressions for delete to authenticated using (public.is_team_member());
create policy team_delete on public.notes for delete to authenticated using (public.is_team_member());

-- Insert-only / read-only histories
do $$
declare t text;
begin
  foreach t in array array['email_template_versions','automation_versions','activity_logs'] loop
    execute format('create policy team_select on public.%I for select to authenticated using (public.is_team_member())', t);
    execute format('create policy team_insert on public.%I for insert to authenticated with check (public.is_team_member())', t);
  end loop;
  foreach t in array array['form_submissions','automation_enrollments','email_jobs','email_messages','email_delivery_events',
                           'website_publications','site_state','team_invitations'] loop
    execute format('create policy team_select on public.%I for select to authenticated using (public.is_team_member())', t);
  end loop;
end $$;
-- Team members may update scheduling-related fields of jobs (retry / cancel) and enrollments via server actions.
create policy team_update on public.email_jobs for update to authenticated using (public.is_team_member()) with check (public.is_team_member());
create policy team_insert on public.email_jobs for insert to authenticated with check (public.is_team_member());
create policy team_update on public.automation_enrollments for update to authenticated using (public.is_team_member()) with check (public.is_team_member());
create policy team_update on public.form_submissions for update to authenticated using (public.is_team_member()) with check (public.is_team_member());

-- Website versions: drafts editable through save_draft(); inserts for new drafts.
create policy team_select on public.website_versions for select to authenticated using (public.is_team_member());
create policy team_insert on public.website_versions for insert to authenticated
  with check (public.is_team_member() and kind = 'draft' and status = 'draft');
create policy team_update on public.website_versions for update to authenticated
  using (public.is_team_member() and kind = 'draft') with check (public.is_team_member() and kind = 'draft');
create policy team_delete on public.website_versions for delete to authenticated
  using (public.is_team_member() and kind = 'draft' and status in ('draft','archived') and published_snapshot_id is null);

-- Settings: team members can read and update.
create policy team_select on public.business_settings for select to authenticated using (public.is_team_member());
create policy team_update on public.business_settings for update to authenticated using (public.is_team_member()) with check (public.is_team_member());

-- Team list visible to members; members can update their own profile name/avatar.
create policy team_select on public.team_members for select to authenticated using (public.is_team_member());
create policy self_update on public.team_members for update to authenticated
  using (user_id = auth.uid() and status = 'active') with check (user_id = auth.uid() and status = 'active');

-- rate_limits: service role only (no policies)

-- Functions: lock down execution
revoke execute on all functions in schema public from public, anon;
grant execute on function public.get_live_site() to anon, authenticated;
grant execute on function public.get_public_settings() to anon, authenticated;
grant execute on function public.get_redirect(text) to anon, authenticated;
grant execute on function public.is_team_member() to authenticated;
grant execute on function public.current_member_id() to authenticated;
grant execute on function public.move_opportunity(uuid, uuid, double precision) to authenticated;
grant execute on function public.set_opportunity_status(uuid, text, text) to authenticated;
grant execute on function public.delete_stage(uuid, uuid) to authenticated;
grant execute on function public.save_draft(uuid, jsonb, int, int) to authenticated;
grant execute on function public.publish_draft(uuid, int) to authenticated;
grant execute on function public.restore_snapshot(uuid) to authenticated;
grant execute on function public.revoke_team_member(uuid) to authenticated;
grant execute on function public.dashboard_metrics(timestamptz, timestamptz) to authenticated;
grant execute on function public.lead_volume(timestamptz, timestamptz, text, text) to authenticated;
-- Server-only (service role):
grant execute on all functions in schema public to service_role;

-- Team-member wrappers for enrollment management (membership checked inside).
create or replace function public.manual_enroll(p_automation_id uuid, p_contact_id uuid, p_opportunity_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); r uuid;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  if exists (select 1 from public.automations where id = p_automation_id and status not in ('active','draft','disabled')) then
    raise exception 'This automation is archived.' using errcode = 'P0001';
  end if;
  r := public.enroll_in_automation(p_automation_id, p_contact_id, p_opportunity_id, null,
         'manual:' || p_contact_id || ':' || coalesce(p_opportunity_id::text, '-') || ':' || extract(epoch from clock_timestamp())::text, me, true);
  if r is null then
    raise exception 'This contact can''t be enrolled. They may already be active in this automation, be archived, or have no email address.' using errcode = 'P0001';
  end if;
  return r;
end $$;

create or replace function public.manual_unenroll(p_enrollment_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id();
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  perform public.cancel_enrollment(p_enrollment_id, 'Removed by a team member', me);
end $$;

-- Disabling an automation stops new enrollments and cancels every unsent email.
-- Re-enabling never resends canceled emails.
create or replace function public.set_automation_status(p_automation_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); a public.automations; e record;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_status not in ('active','disabled','archived','draft') then raise exception 'bad status'; end if;
  select * into a from public.automations where id = p_automation_id for update;
  if a.id is null then raise exception 'Automation not found'; end if;
  if p_status = 'active' and a.current_version_id is null then
    raise exception 'Add at least one email before turning this automation on.' using errcode = 'P0001';
  end if;
  update public.automations set status = p_status, updated_by = me where id = a.id;
  if p_status in ('disabled','archived') then
    for e in select id from public.automation_enrollments where automation_id = a.id and status = 'active' loop
      perform public.cancel_enrollment(e.id, case when p_status = 'disabled' then 'Automation turned off' else 'Automation archived' end, me);
    end loop;
  end if;
  perform public.log_activity('automation.' || p_status,
    format('%s automation "%s"', case p_status when 'active' then 'Turned on' when 'disabled' then 'Turned off' when 'archived' then 'Archived' else 'Moved to draft' end, a.name),
    'automation', a.id, null, null, me);
end $$;

-- Archiving a contact cancels enrollments whose automation cancels on archive.
create or replace function public.set_contact_archived(p_contact_id uuid, p_archived boolean)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); e record;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  update public.contacts set archived_at = case when p_archived then now() else null end where id = p_contact_id;
  if p_archived then
    for e in select en.id from public.automation_enrollments en join public.automations a on a.id = en.automation_id
             where en.contact_id = p_contact_id and en.status = 'active' and a.cancel_on_archived loop
      perform public.cancel_enrollment(e.id, 'Contact archived', me);
    end loop;
  end if;
  perform public.log_activity(case when p_archived then 'contact.archived' else 'contact.restored' end,
    case when p_archived then 'Contact archived' else 'Contact restored' end, 'contact', p_contact_id, p_contact_id, null, me);
end $$;

grant execute on function public.manual_enroll(uuid, uuid, uuid) to authenticated;
grant execute on function public.manual_unenroll(uuid) to authenticated;
grant execute on function public.set_automation_status(uuid, text) to authenticated;
grant execute on function public.set_contact_archived(uuid, boolean) to authenticated;
grant execute on function public.manual_enroll(uuid, uuid, uuid) to service_role;
grant execute on function public.manual_unenroll(uuid) to service_role;
grant execute on function public.set_automation_status(uuid, text) to service_role;
grant execute on function public.set_contact_archived(uuid, boolean) to service_role;
alter default privileges in schema public revoke execute on functions from public, anon;

-- ---------------------------------------------------------------------------
-- Storage buckets (Supabase Storage). 'media' is public-read (website images use
-- unguessable immutable keys); 'submissions' is private (visitor photo uploads).
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('media', 'media', true, 15728640, array['image/jpeg','image/png','image/webp','image/gif','image/avif','image/svg+xml','video/mp4','video/webm']),
           ('submissions', 'submissions', false, 10485760, array['image/jpeg','image/png','image/webp','image/gif','image/heic','application/pdf'])
    on conflict (id) do nothing;
    execute 'create policy "team read media" on storage.objects for select to authenticated using (bucket_id in (''media'',''submissions'') and public.is_team_member())';
    execute 'create policy "team upload media" on storage.objects for insert to authenticated with check (bucket_id = ''media'' and public.is_team_member())';
  end if;
end $$;
