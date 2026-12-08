-- Business logic functions. All multi-step workflows run inside one transaction.

-- ---------------------------------------------------------------------------
-- Activity log helper
-- ---------------------------------------------------------------------------
create or replace function public.log_activity(
  p_type text, p_summary text, p_entity_type text default null, p_entity_id uuid default null,
  p_contact_id uuid default null, p_opportunity_id uuid default null,
  p_actor_id uuid default null, p_details jsonb default '{}', p_actor_type text default null
) returns void language sql security definer set search_path = public as $$
  insert into public.activity_logs (type, summary, entity_type, entity_id, contact_id, opportunity_id, actor_type, actor_id, details)
  values (p_type, p_summary, p_entity_type, p_entity_id, p_contact_id, p_opportunity_id,
          coalesce(p_actor_type, case when p_actor_id is null then 'system' else 'user' end), p_actor_id, coalesce(p_details, '{}'));
$$;

-- ---------------------------------------------------------------------------
-- Automation enrollment
-- Schedules every email step up front (pinned to the enrolled version);
-- eligibility is re-checked by the sender immediately before each send.
-- Returns the enrollment id, or null if skipped (duplicate / not eligible).
-- ---------------------------------------------------------------------------
create or replace function public.enroll_in_automation(
  p_automation_id uuid, p_contact_id uuid, p_opportunity_id uuid, p_submission_id uuid,
  p_event_key text, p_actor_id uuid default null, p_force boolean default false
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  a public.automations;
  v public.automation_versions;
  c public.contacts;
  enr_id uuid;
  step jsonb;
  t timestamptz := now();
  idx int := 0;
  email_count int := 0;
  tv public.email_template_versions;
begin
  select * into a from public.automations where id = p_automation_id;
  if a.id is null or a.current_version_id is null then return null; end if;
  if a.status <> 'active' and not p_force then return null; end if;
  if a.status = 'archived' then return null; end if;
  select * into c from public.contacts where id = p_contact_id;
  if c.id is null or c.archived_at is not null or c.anonymized_at is not null then return null; end if;
  if c.email_normalized is null then return null; end if;

  -- Avoid repeatedly enrolling the same contact unless explicitly allowed or manually forced.
  if not a.allow_reenrollment and not p_force and exists (
    select 1 from public.automation_enrollments e where e.automation_id = a.id and e.contact_id = p_contact_id
  ) then return null; end if;
  -- Never run two active enrollments of the same automation for the same contact.
  if exists (select 1 from public.automation_enrollments e where e.automation_id = a.id and e.contact_id = p_contact_id and e.status = 'active') then
    return null;
  end if;

  select * into v from public.automation_versions where id = a.current_version_id;

  insert into public.automation_enrollments (automation_id, automation_version_id, contact_id, opportunity_id, submission_id, event_key, trigger_type, enrolled_by)
  values (a.id, v.id, p_contact_id, p_opportunity_id, p_submission_id, p_event_key, a.trigger_type, p_actor_id)
  on conflict (automation_id, event_key) do nothing
  returning id into enr_id;
  if enr_id is null then return null; end if;

  for step in select * from jsonb_array_elements(v.steps) loop
    if step->>'type' = 'wait' then
      t := t + make_interval(
        mins => case when step->>'unit' = 'minutes' then (step->>'amount')::int else 0 end,
        hours => case when step->>'unit' = 'hours' then (step->>'amount')::int else 0 end,
        days => case when step->>'unit' = 'days' then (step->>'amount')::int else 0 end);
    elsif step->>'type' = 'email' then
      select * into tv from public.email_template_versions where id = (step->>'templateVersionId')::uuid;
      if tv.id is not null then
        insert into public.email_jobs (kind, idempotency_key, category, to_email, to_name, scheduled_for, template_version_id,
          context, contact_id, opportunity_id, submission_id, enrollment_id, automation_id, step_index, created_by)
        values ('automation', 'enr:' || enr_id || ':' || idx, coalesce(step->>'category', 'transactional'), c.email, c.full_name, t, tv.id,
          jsonb_build_object('contactId', p_contact_id, 'opportunityId', p_opportunity_id, 'submissionId', p_submission_id),
          p_contact_id, p_opportunity_id, p_submission_id, enr_id, a.id, idx, p_actor_id);
        email_count := email_count + 1;
      end if;
    end if;
    idx := idx + 1;
  end loop;

  if email_count = 0 then
    update public.automation_enrollments set status = 'completed', completed_at = now() where id = enr_id;
  end if;

  perform public.log_activity('automation.enrolled', format('Enrolled in "%s"', a.name), 'automation', a.id,
    p_contact_id, p_opportunity_id, p_actor_id, jsonb_build_object('enrollmentId', enr_id, 'eventKey', p_event_key, 'emails', email_count));
  return enr_id;
end $$;

create or replace function public.cancel_enrollment(p_enrollment_id uuid, p_reason text, p_actor_id uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare e public.automation_enrollments; aname text;
begin
  update public.automation_enrollments set status = 'canceled', cancel_reason = p_reason, canceled_at = now(), canceled_by = p_actor_id
  where id = p_enrollment_id and status = 'active' returning * into e;
  if e.id is null then return; end if;
  update public.email_jobs set status = 'canceled', status_reason = p_reason, updated_at = now()
  where enrollment_id = p_enrollment_id and status = 'scheduled';
  select name into aname from public.automations where id = e.automation_id;
  perform public.log_activity('automation.unenrolled', format('Removed from "%s" — %s', aname, p_reason), 'automation', e.automation_id,
    e.contact_id, e.opportunity_id, p_actor_id, jsonb_build_object('enrollmentId', e.id, 'reason', p_reason));
end $$;

-- Cancel active enrollments for an opportunity according to each automation's cancellation rules.
create or replace function public.apply_opportunity_cancellations(p_opportunity_id uuid, p_actor_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o public.opportunities; r record;
begin
  select * into o from public.opportunities where id = p_opportunity_id;
  for r in
    select e.id, a.cancel_on_stage_ids, a.cancel_on_won, a.cancel_on_lost, s.name as stage_name
    from public.automation_enrollments e join public.automations a on a.id = e.automation_id
    left join public.pipeline_stages s on s.id = o.stage_id
    where e.opportunity_id = p_opportunity_id and e.status = 'active'
  loop
    if o.stage_id = any (r.cancel_on_stage_ids) then
      perform public.cancel_enrollment(r.id, format('Opportunity moved to %s', r.stage_name), p_actor_id);
    elsif o.status = 'won' and r.cancel_on_won then
      perform public.cancel_enrollment(r.id, 'Opportunity marked won', p_actor_id);
    elsif o.status = 'lost' and r.cancel_on_lost then
      perform public.cancel_enrollment(r.id, 'Opportunity marked lost', p_actor_id);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Lead capture. Called only by the server (service role) after validation,
-- Turnstile verification and rate limiting. Single transaction:
-- submission + contact match + opportunity + notification jobs + automations.
-- ---------------------------------------------------------------------------
create or replace function public.submit_lead(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  existing public.form_submissions;
  sub_id uuid := gen_random_uuid();
  email_n text := nullif(lower(trim(p->>'email')), '');
  phone_n text := nullif(p->>'phoneNormalized', '');
  by_email uuid[]; by_phone uuid[];
  v_contact_id uuid; v_match text; v_conflict uuid[];
  opp_id uuid; v_stage uuid;
  fname text := nullif(trim(p->>'firstName'), ''); lname text := nullif(trim(p->>'lastName'), '');
  v_full_name text := nullif(trim(p->>'name'), '');
  v_form_key text := p->>'formKey';
  v_is_test boolean := coalesce((p->>'isTest')::boolean, false);
  ns public.form_notification_settings; tmpl public.email_templates; rcp record;
  a record; jobs int := 0; enrollments int := 0;
  v_source text := coalesce(nullif(p->>'source', ''), 'Website form');
begin
  -- Idempotency: the same submission id never creates a second lead.
  select * into existing from public.form_submissions where idempotency_key = p->>'idempotencyKey';
  if existing.id is not null then
    return jsonb_build_object('submissionId', existing.id, 'duplicate', true);
  end if;
  perform pg_advisory_xact_lock(hashtext('submit_lead:' || (p->>'idempotencyKey')));
  select * into existing from public.form_submissions where idempotency_key = p->>'idempotencyKey';
  if existing.id is not null then
    return jsonb_build_object('submissionId', existing.id, 'duplicate', true);
  end if;

  -- Contact matching (never silently merge conflicting people).
  if email_n is not null then
    select array_agg(id) into by_email from public.contacts where email_normalized = email_n and archived_at is null and anonymized_at is null;
  end if;
  if phone_n is not null then
    select array_agg(id) into by_phone from public.contacts where phone_normalized = phone_n and archived_at is null and anonymized_at is null;
  end if;

  if coalesce(array_length(by_email,1),0) = 1 and (coalesce(array_length(by_phone,1),0) = 0 or by_phone = by_email) then
    v_contact_id := by_email[1]; v_match := 'matched';
  elsif coalesce(array_length(by_email,1),0) = 0 and coalesce(array_length(by_phone,1),0) = 1
        and (email_n is null or (select email_normalized is null from public.contacts where id = by_phone[1])) then
    -- phone-only match is safe only when it can't hide a different email address
    v_contact_id := by_phone[1]; v_match := 'matched';
  elsif coalesce(array_length(by_email,1),0) + coalesce(array_length(by_phone,1),0) > 0 then
    -- ambiguous: email matches one person, phone another (or multiple matches)
    select array_agg(distinct x) into v_conflict from unnest(coalesce(by_email,'{}') || coalesce(by_phone,'{}')) x;
    v_match := 'conflict';
  else
    v_match := 'new_contact';
  end if;

  if v_contact_id is null then
    insert into public.contacts (first_name, last_name, full_name, email, email_normalized, phone, phone_normalized, address, source,
      needs_review, review_reason)
    values (fname, lname, v_full_name, nullif(trim(p->>'email'),''), email_n, nullif(p->>'phone',''), phone_n, nullif(p->>'address',''), v_source,
      v_match = 'conflict', case when v_match = 'conflict' then 'This inquiry''s email and phone match different existing contacts. Review and merge manually if they are the same person.' end)
    returning id into v_contact_id;
    perform public.log_activity('contact.created', format('Contact created from %s', coalesce(p->>'formName', v_form_key)), 'contact', v_contact_id, v_contact_id, null, null, '{}', 'visitor');
  else
    -- Fill blanks only; never overwrite existing info with empty values.
    update public.contacts set
      full_name = coalesce(contacts.full_name, v_full_name),
      first_name = coalesce(contacts.first_name, fname), last_name = coalesce(contacts.last_name, lname),
      email = coalesce(contacts.email, nullif(trim(p->>'email'),'')), email_normalized = coalesce(contacts.email_normalized, email_n),
      phone = coalesce(contacts.phone, nullif(p->>'phone','')), phone_normalized = coalesce(contacts.phone_normalized, phone_n),
      address = coalesce(contacts.address, nullif(p->>'address','')),
      last_activity_at = now()
    where contacts.id = v_contact_id;
  end if;

  insert into public.form_submissions (id, form_key, idempotency_key, contact_id, data, form_snapshot, name, email, phone, address, service, message,
    source_page, referrer, utm, match_status, conflict_contact_ids, is_test)
  values (sub_id, v_form_key, p->>'idempotencyKey', v_contact_id, p->'data', p->'formSnapshot', v_full_name, nullif(trim(p->>'email'),''), nullif(p->>'phone',''),
    nullif(p->>'address',''), nullif(p->>'service',''), nullif(p->>'message',''), nullif(p->>'sourcePage',''), nullif(p->>'referrer',''), p->'utm',
    v_match, v_conflict, v_is_test);

  -- Opportunity in the configured initial stage, unassigned.
  select id into v_stage from public.pipeline_stages where is_initial and archived_at is null limit 1;
  if v_stage is null then select id into v_stage from public.pipeline_stages where archived_at is null order by position limit 1; end if;
  if v_stage is not null and coalesce((p->>'createOpportunity')::boolean, true) then
    insert into public.opportunities (contact_id, name, service, stage_id, source, submission_id, needs_review)
    values (v_contact_id, coalesce(v_full_name, nullif(trim(p->>'email'),''), 'Website inquiry') || coalesce(' — ' || nullif(p->>'service',''), ''),
      nullif(p->>'service',''), v_stage, v_source, sub_id, v_match = 'conflict')
    returning id into opp_id;
    update public.form_submissions set opportunity_id = opp_id where id = sub_id;
    perform public.log_activity('opportunity.created', 'Opportunity created from website inquiry', 'opportunity', opp_id, v_contact_id, opp_id, null, '{}', 'visitor');
  end if;

  perform public.log_activity('form.submitted', format('Submitted "%s"', coalesce(p->>'formName', v_form_key)), 'form_submission', sub_id,
    v_contact_id, opp_id, null, jsonb_build_object('formKey', v_form_key, 'match', v_match, 'test', v_is_test), 'visitor');

  -- Internal notifications: one durable job per enabled recipient.
  select * into ns from public.form_notification_settings where form_notification_settings.form_key = v_form_key;
  if ns.form_key is not null and ns.enabled then
    select * into tmpl from public.email_templates where id = ns.template_id;
    for rcp in select * from public.form_notification_recipients r where r.form_key = ns.form_key and r.enabled loop
      insert into public.email_jobs (kind, idempotency_key, category, to_email, to_name, template_version_id, context, contact_id, opportunity_id, submission_id, form_key)
      values ('notification', 'notif:' || sub_id || ':' || rcp.id, 'transactional', rcp.email, rcp.name, tmpl.current_version_id,
        jsonb_build_object('contactId', v_contact_id, 'opportunityId', opp_id, 'submissionId', sub_id), v_contact_id, opp_id, sub_id, v_form_key);
      jobs := jobs + 1;
    end loop;
  end if;

  -- Customer automations triggered by this form.
  if not v_is_test or coalesce((p->>'testRunAutomations')::boolean, false) then
    for a in select id from public.automations
      where status = 'active' and trigger_type = 'form_submitted'
        and (trigger_form_key is null or trigger_form_key = v_form_key)
    loop
      if public.enroll_in_automation(a.id, v_contact_id, opp_id, sub_id, 'submission:' || sub_id, null, false) is not null then
        enrollments := enrollments + 1;
      end if;
    end loop;
  end if;

  if jobs > 0 then
    perform public.log_activity('email.scheduled', format('%s team notification(s) queued', jobs), 'form_submission', sub_id, v_contact_id, opp_id);
  end if;

  return jsonb_build_object('submissionId', sub_id, 'contactId', v_contact_id, 'opportunityId', opp_id, 'match', v_match,
    'duplicate', false, 'notificationJobs', jobs, 'enrollments', enrollments);
end $$;

-- ---------------------------------------------------------------------------
-- Opportunity changes (called by team members; checks membership itself)
-- ---------------------------------------------------------------------------
create or replace function public.move_opportunity(p_opportunity_id uuid, p_stage_id uuid, p_position double precision default null)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); o public.opportunities; s public.pipeline_stages; a record; old_stage text;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into o from public.opportunities where id = p_opportunity_id for update;
  if o.id is null then raise exception 'Opportunity not found'; end if;
  select * into s from public.pipeline_stages where id = p_stage_id and archived_at is null;
  if s.id is null then raise exception 'Stage not found'; end if;
  if o.stage_id = p_stage_id then
    if p_position is not null then update public.opportunities set position = p_position where id = o.id; end if;
    return;
  end if;
  select name into old_stage from public.pipeline_stages where id = o.stage_id;
  update public.opportunities set stage_id = p_stage_id, stage_changed_at = now(), last_activity_at = now(),
    position = coalesce(p_position, position) where id = o.id;
  perform public.log_activity('opportunity.stage_changed', format('Moved from %s to %s', old_stage, s.name), 'opportunity', o.id,
    o.contact_id, o.id, me, jsonb_build_object('from', o.stage_id, 'to', p_stage_id));
  perform public.apply_opportunity_cancellations(o.id, me);
  if o.status = 'open' or true then
    for a in select id, allow_reenrollment from public.automations where status = 'active' and trigger_type = 'stage_entered' and trigger_stage_id = p_stage_id loop
      if o.contact_id is not null then
        perform public.enroll_in_automation(a.id, o.contact_id, o.id, o.submission_id,
          'stage:' || o.id || ':' || p_stage_id || case when a.allow_reenrollment then ':' || extract(epoch from clock_timestamp())::text else '' end, me, false);
      end if;
    end loop;
  end if;
end $$;

create or replace function public.set_opportunity_status(p_opportunity_id uuid, p_status text, p_lost_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); o public.opportunities;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_status not in ('open','won','lost') then raise exception 'Invalid status'; end if;
  select * into o from public.opportunities where id = p_opportunity_id for update;
  if o.id is null then raise exception 'Opportunity not found'; end if;
  if o.status = p_status and coalesce(o.lost_reason,'') = coalesce(p_lost_reason,'') then return; end if;
  update public.opportunities set status = p_status,
    lost_reason = case when p_status = 'lost' then nullif(trim(p_lost_reason), '') else null end,
    closed_at = case when p_status = 'open' then null else now() end, last_activity_at = now()
  where id = o.id;
  perform public.log_activity('opportunity.status_changed',
    case p_status when 'won' then 'Marked won' when 'lost' then 'Marked lost' || coalesce(' — ' || nullif(trim(p_lost_reason),''), '') else 'Reopened' end,
    'opportunity', o.id, o.contact_id, o.id, me, jsonb_build_object('from', o.status, 'to', p_status));
  perform public.apply_opportunity_cancellations(o.id, me);
end $$;

-- Delete a stage only after moving its opportunities elsewhere; blocked if automations depend on it.
create or replace function public.delete_stage(p_stage_id uuid, p_move_to uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); n int; s public.pipeline_stages;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into s from public.pipeline_stages where id = p_stage_id for update;
  if exists (select 1 from public.automations where status <> 'archived' and (trigger_stage_id = p_stage_id or p_stage_id = any (cancel_on_stage_ids))) then
    raise exception 'This stage is used by an automation. Update that automation first.' using errcode = 'P0001';
  end if;
  select count(*) into n from public.opportunities where stage_id = p_stage_id;
  if n > 0 then
    if p_move_to is null or p_move_to = p_stage_id or not exists (select 1 from public.pipeline_stages where id = p_move_to and archived_at is null) then
      raise exception 'Choose another stage for the % opportunities in this stage.', n using errcode = 'P0001';
    end if;
    update public.opportunities set stage_id = p_move_to, stage_changed_at = now() where stage_id = p_stage_id;
  end if;
  if (select count(*) from public.pipeline_stages where archived_at is null) <= 1 then
    raise exception 'The pipeline needs at least one stage.' using errcode = 'P0001';
  end if;
  update public.pipeline_stages set archived_at = now(), is_initial = false where id = p_stage_id;
  if s.is_initial then
    update public.pipeline_stages set is_initial = true
    where id = (select id from public.pipeline_stages where archived_at is null order by position limit 1);
  end if;
  perform public.log_activity('pipeline.stage_removed', format('Removed stage "%s"', s.name), 'pipeline_stage', s.id, null, null, me,
    jsonb_build_object('movedOpportunities', n, 'movedTo', p_move_to));
end $$;

-- ---------------------------------------------------------------------------
-- Website versions: save, publish, restore (atomic, race-safe)
-- ---------------------------------------------------------------------------
create or replace function public.save_draft(p_version_id uuid, p_content jsonb, p_schema_version int, p_expected_revision int)
returns int language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); r int;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  update public.website_versions set content = p_content, schema_version = p_schema_version, revision = revision + 1,
    updated_at = now(), updated_by = me
  where id = p_version_id and kind = 'draft' and status = 'draft' and revision = p_expected_revision
  returning revision into r;
  if r is null then
    if exists (select 1 from public.website_versions where id = p_version_id and kind = 'draft' and status = 'draft') then
      raise exception 'CONFLICT: This draft was changed by someone else. Reload to see the latest version.' using errcode = 'P0001';
    end if;
    raise exception 'This version can no longer be edited.' using errcode = 'P0001';
  end if;
  return r;
end $$;

create or replace function public.publish_draft(p_draft_id uuid, p_expected_revision int)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); d public.website_versions; prev uuid; snap uuid; num int;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  -- serialize all publish/restore operations
  select active_version_id into prev from public.site_state where id = 1 for update;
  select * into d from public.website_versions where id = p_draft_id for update;
  if d.id is null or d.kind <> 'draft' or d.status <> 'draft' then raise exception 'Only drafts can be published.' using errcode = 'P0001'; end if;
  if d.revision <> p_expected_revision then
    raise exception 'CONFLICT: This draft changed since you last loaded it. Reload and review before publishing.' using errcode = 'P0001';
  end if;
  select coalesce(max(version_number), 0) + 1 into num from public.website_versions where kind = 'snapshot';
  insert into public.website_versions (name, kind, status, content, schema_version, source_version_id, version_number,
    created_by, updated_by, published_at, published_by)
  values (d.name, 'snapshot', 'published', d.content, d.schema_version, d.id, num, me, me, now(), me)
  returning id into snap;
  update public.site_state set active_version_id = snap, updated_at = now(), updated_by = me where id = 1;
  update public.website_versions set status = 'archived', archived_at = now(), published_snapshot_id = snap, updated_at = now(), updated_by = me
  where id = d.id;
  insert into public.website_publications (action, version_id, previous_version_id, source_draft_id, actor_id)
  values ('publish', snap, prev, d.id, me);
  perform public.log_activity('website.published', format('Published "%s" (version %s)', d.name, num), 'website_version', snap, null, null, me,
    jsonb_build_object('previousVersionId', prev, 'draftId', d.id));
  return snap;
end $$;

create or replace function public.restore_snapshot(p_snapshot_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); prev uuid; s public.website_versions;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  select active_version_id into prev from public.site_state where id = 1 for update;
  select * into s from public.website_versions where id = p_snapshot_id;
  if s.id is null or s.kind <> 'snapshot' then raise exception 'Only previously published versions can be restored.' using errcode = 'P0001'; end if;
  if prev = s.id then return; end if;
  update public.site_state set active_version_id = s.id, updated_at = now(), updated_by = me where id = 1;
  insert into public.website_publications (action, version_id, previous_version_id, actor_id) values ('restore', s.id, prev, me);
  perform public.log_activity('website.restored', format('Restored "%s" (version %s) to the live website', s.name, s.version_number),
    'website_version', s.id, null, null, me, jsonb_build_object('previousVersionId', prev));
end $$;

-- Used once (via service role) to seed the very first live version. Idempotent.
create or replace function public.seed_initial_site(p_content jsonb, p_schema_version int)
returns uuid language plpgsql security definer set search_path = public as $$
declare snap uuid;
begin
  perform 1 from public.site_state where id = 1 for update;
  if exists (select 1 from public.website_versions) then
    return (select active_version_id from public.site_state where id = 1);
  end if;
  insert into public.website_versions (name, kind, status, content, schema_version, version_number, published_at)
  values ('Original website', 'snapshot', 'published', p_content, p_schema_version, 1, now()) returning id into snap;
  update public.site_state set active_version_id = snap, updated_at = now() where id = 1;
  insert into public.website_publications (action, version_id) values ('initial', snap);
  perform public.log_activity('website.published', 'Imported the original website as version 1', 'website_version', snap);
  return snap;
end $$;

-- Public read of the live site content (the only website data anon may read).
create or replace function public.get_live_site() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', v.id, 'content', v.content, 'schemaVersion', v.schema_version, 'publishedAt', v.published_at)
  from public.site_state s join public.website_versions v on v.id = s.active_version_id where s.id = 1;
$$;

create or replace function public.get_public_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('gaMeasurementId', ga_measurement_id, 'gscVerification', gsc_verification, 'timezone', timezone)
  from public.business_settings where id = 1;
$$;

create or replace function public.get_redirect(p_path text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('destination', destination, 'permanent', permanent)
  from public.redirects where enabled and source_path = p_path limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Email queue
-- ---------------------------------------------------------------------------
-- Atomically claim due jobs. Expired leases are reclaimed (the sender reuses the
-- stored snapshot and provider idempotency key, so a reclaimed job cannot double-send
-- within the provider's idempotency window; older ambiguous jobs are flagged instead).
create or replace function public.claim_email_jobs(p_limit int default 10, p_lease_seconds int default 120)
returns setof public.email_jobs language plpgsql security definer set search_path = public as $$
begin
  -- Ambiguous: processing for > 23h with an expired lease → needs human review, never auto-resend.
  update public.email_jobs set status = 'unconfirmed', status_reason = 'Delivery could not be confirmed. Check the provider dashboard before resending.',
    locked_until = null
  where status = 'processing' and locked_until < now() and first_attempt_at < now() - interval '23 hours';

  return query
  update public.email_jobs j set status = 'processing', attempts = j.attempts + 1, locked_until = now() + make_interval(secs => p_lease_seconds),
    first_attempt_at = coalesce(j.first_attempt_at, now()), updated_at = now()
  where j.id in (
    select id from public.email_jobs
    where (status = 'scheduled' and scheduled_for <= now())
       or (status = 'processing' and locked_until < now())
    order by scheduled_for
    limit p_limit
    for update skip locked
  )
  returning j.*;
end $$;

-- Claim one specific job (used for immediate sends right after a submission).
create or replace function public.claim_email_job(p_job_id uuid, p_lease_seconds int default 120)
returns setof public.email_jobs language sql security definer set search_path = public as $$
  update public.email_jobs j set status = 'processing', attempts = j.attempts + 1, locked_until = now() + make_interval(secs => p_lease_seconds),
    first_attempt_at = coalesce(j.first_attempt_at, now()), updated_at = now()
  where j.id = (select id from public.email_jobs where id = p_job_id and status = 'scheduled' and scheduled_for <= now() for update skip locked)
  returning j.*;
$$;

create or replace function public.finish_email_job(p_job_id uuid, p_status text, p_provider_id text, p_error text, p_retry_at timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare j public.email_jobs; summary text;
begin
  select * into j from public.email_jobs where id = p_job_id for update;
  if j.id is null or j.status <> 'processing' then return; end if;
  if p_status = 'retry' then
    if j.attempts >= j.max_attempts then
      update public.email_jobs set status = 'failed', last_error = p_error, locked_until = null where id = j.id;
      perform public.log_activity('email.failed', format('Email to %s failed after %s attempts', j.to_email, j.attempts), 'email_job', j.id, j.contact_id, j.opportunity_id,
        null, jsonb_build_object('error', left(p_error, 500)));
    else
      update public.email_jobs set status = 'scheduled', last_error = p_error, scheduled_for = p_retry_at, locked_until = null where id = j.id;
    end if;
    return;
  end if;
  update public.email_jobs set status = p_status, provider_message_id = coalesce(p_provider_id, provider_message_id),
    last_error = case when p_status = 'failed' then p_error else last_error end,
    status_reason = case when p_status in ('suppressed','canceled') then p_error else status_reason end,
    sent_at = case when p_status = 'sent' then now() else sent_at end, locked_until = null
  where id = j.id;
  summary := case p_status when 'sent' then format('Email sent to %s', j.to_email)
                           when 'failed' then format('Email to %s failed', j.to_email)
                           when 'suppressed' then format('Email to %s not sent — %s', j.to_email, p_error)
                           when 'canceled' then format('Email to %s canceled — %s', j.to_email, p_error)
                           else format('Email to %s: %s', j.to_email, p_status) end;
  perform public.log_activity('email.' || p_status, summary, 'email_job', j.id, j.contact_id, j.opportunity_id);
  -- complete enrollment when no scheduled/processing jobs remain
  if j.enrollment_id is not null and not exists (
    select 1 from public.email_jobs where enrollment_id = j.enrollment_id and status in ('scheduled','processing')
  ) then
    update public.automation_enrollments set status = 'completed', completed_at = now() where id = j.enrollment_id and status = 'active';
  end if;
end $$;

-- Apply a verified provider webhook event; idempotent and order-safe.
create or replace function public.apply_email_event(p_event_id text, p_type text, p_provider_id text, p_occurred timestamptz, p_payload jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare j public.email_jobs; rank_new int; rank_old int; new_status text; em text;
begin
  insert into public.email_delivery_events (provider_event_id, event_type, provider_message_id, occurred_at, payload)
  values (p_event_id, p_type, p_provider_id, p_occurred, p_payload) on conflict (provider_event_id) do nothing;
  if not found then return 'duplicate'; end if;
  select * into j from public.email_jobs where provider_message_id = p_provider_id for update;
  if j.id is null then return 'unknown_message'; end if;
  update public.email_delivery_events set job_id = j.id where provider_event_id = p_event_id;
  new_status := case p_type
    when 'email.sent' then 'sent' when 'email.delivered' then 'delivered' when 'email.bounced' then 'bounced'
    when 'email.complained' then 'complained' when 'email.failed' then 'failed' else null end;
  if new_status is null then return 'ignored'; end if;
  -- terminal-ish ordering so late "sent" events never downgrade "delivered"/"bounced"
  rank_new := case new_status when 'sent' then 1 when 'delivered' then 2 when 'failed' then 3 when 'bounced' then 3 when 'complained' then 4 end;
  rank_old := case j.status when 'sent' then 1 when 'unconfirmed' then 1 when 'processing' then 0 when 'delivered' then 2 when 'failed' then 3 when 'bounced' then 3 when 'complained' then 4 else 0 end;
  if rank_new > rank_old then
    update public.email_jobs set status = new_status,
      delivered_at = case when new_status = 'delivered' then coalesce(p_occurred, now()) else delivered_at end,
      sent_at = coalesce(sent_at, case when new_status in ('sent','delivered') then coalesce(p_occurred, now()) end),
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
  end if;
  return 'applied';
end $$;

-- ---------------------------------------------------------------------------
-- Team
-- ---------------------------------------------------------------------------
create or replace function public.revoke_team_member(p_member_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); m public.team_members;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  perform 1 from public.team_members where status = 'active' for update;
  select * into m from public.team_members where id = p_member_id;
  if m.id is null or m.status <> 'active' then return; end if;
  if (select count(*) from public.team_members where status = 'active') <= 1 then
    raise exception 'You can''t remove the last administrator. Invite someone else first.' using errcode = 'P0001';
  end if;
  update public.team_members set status = 'revoked', revoked_at = now(), revoked_by = me where id = m.id;
  perform public.log_activity('team.revoked', format('Removed access for %s', m.email), 'team_member', m.id, null, null, me);
end $$;

-- ---------------------------------------------------------------------------
-- Reporting
-- ---------------------------------------------------------------------------
-- Definitions:
--   new_leads        : website form submissions (excluding tests) created in range
--   open_count/value : opportunities with status 'open' right now (not archived)
--   won_value        : value of opportunities marked won (closed_at) within range
--   conversion_rate  : of opportunities created in range that are now closed (won or lost),
--                      the share that were won. null when nothing has closed.
create or replace function public.dashboard_metrics(p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_team_member() then raise exception 'not authorized' using errcode = '42501'; end if;
  select jsonb_build_object(
    'newLeads', (select count(*) from public.form_submissions where not is_test and created_at >= p_from and created_at < p_to),
    'openCount', (select count(*) from public.opportunities where status = 'open' and archived_at is null),
    'openValueCents', (select coalesce(sum(value_cents),0) from public.opportunities where status = 'open' and archived_at is null),
    'wonCount', (select count(*) from public.opportunities where status = 'won' and archived_at is null and closed_at >= p_from and closed_at < p_to),
    'wonValueCents', (select coalesce(sum(value_cents),0) from public.opportunities where status = 'won' and archived_at is null and closed_at >= p_from and closed_at < p_to),
    'cohortCreated', (select count(*) from public.opportunities where archived_at is null and created_at >= p_from and created_at < p_to),
    'cohortWon', (select count(*) from public.opportunities where archived_at is null and status = 'won' and created_at >= p_from and created_at < p_to),
    'cohortLost', (select count(*) from public.opportunities where archived_at is null and status = 'lost' and created_at >= p_from and created_at < p_to),
    'sources', (select coalesce(jsonb_agg(x), '[]') from (
        select coalesce(nullif(o.source,''), 'Unknown') as source, count(*) as count from public.opportunities o
        where o.archived_at is null and o.created_at >= p_from and o.created_at < p_to group by 1 order by 2 desc limit 8) x),
    'forms', (select coalesce(jsonb_agg(x), '[]') from (
        select form_key, count(*) as count from public.form_submissions where not is_test and created_at >= p_from and created_at < p_to group by 1 order by 2 desc) x),
    'stages', (select coalesce(jsonb_agg(x order by x.position), '[]') from (
        select s.id, s.name, s.color, s.position, count(o.id) as count, coalesce(sum(o.value_cents),0) as value_cents
        from public.pipeline_stages s left join public.opportunities o on o.stage_id = s.id and o.status = 'open' and o.archived_at is null
        where s.archived_at is null group by s.id) x)
  ) into r;
  return r;
end $$;

create or replace function public.lead_volume(p_from timestamptz, p_to timestamptz, p_tz text, p_bucket text)
returns table (bucket date, count bigint) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_team_member() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_bucket not in ('day','week','month') then raise exception 'bad bucket'; end if;
  return query
  with series as (
    select generate_series(date_trunc(p_bucket, p_from at time zone p_tz), date_trunc(p_bucket, (p_to - interval '1 second') at time zone p_tz), ('1 ' || p_bucket)::interval)::date as b
  )
  select s.b, count(f.id) from series s
  left join public.form_submissions f on not f.is_test and f.created_at >= p_from and f.created_at < p_to
    and date_trunc(p_bucket, f.created_at at time zone p_tz)::date = s.b
  group by s.b order by s.b;
end $$;
