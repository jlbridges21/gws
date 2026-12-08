-- CRM: contact merge, personal-data deletion, pipeline stage helpers and paginated list queries.
-- All mutating functions check membership with current_member_id() and log to activity_logs.

-- ---------------------------------------------------------------------------
-- Merge two contacts that turned out to be the same person.
-- Moves submissions, opportunities, notes, email jobs, enrollments and suppressions
-- from p_merge into p_keep, fills blank fields on p_keep, then archives p_merge.
-- Nothing is deleted.
-- ---------------------------------------------------------------------------
create or replace function public.merge_contacts(p_keep uuid, p_merge uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.current_member_id();
  k public.contacts; m public.contacts;
  moved_subs int; moved_opps int; moved_notes int; moved_jobs int; moved_enr int;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_keep is null or p_merge is null or p_keep = p_merge then
    raise exception 'Choose two different contacts to merge.' using errcode = 'P0001';
  end if;
  -- lock both rows in a stable order to avoid deadlocks
  perform 1 from public.contacts where id in (p_keep, p_merge) order by id for update;
  select * into k from public.contacts where id = p_keep;
  select * into m from public.contacts where id = p_merge;
  if k.id is null or m.id is null then raise exception 'Contact not found' using errcode = 'P0001'; end if;
  if k.anonymized_at is not null or m.anonymized_at is not null then
    raise exception 'Contacts whose personal data was deleted can''t be merged.' using errcode = 'P0001';
  end if;

  update public.form_submissions set contact_id = p_keep where contact_id = p_merge;
  get diagnostics moved_subs = row_count;
  update public.opportunities set contact_id = p_keep, needs_review = false where contact_id = p_merge;
  get diagnostics moved_opps = row_count;
  update public.notes set contact_id = p_keep where contact_id = p_merge;
  get diagnostics moved_notes = row_count;
  update public.email_jobs set contact_id = p_keep where contact_id = p_merge;
  get diagnostics moved_jobs = row_count;
  update public.automation_enrollments set contact_id = p_keep where contact_id = p_merge;
  get diagnostics moved_enr = row_count;
  update public.email_suppressions set contact_id = p_keep where contact_id = p_merge;
  update public.opportunities set needs_review = false where contact_id = p_keep and needs_review;

  -- external_id is unique: release it from the merged contact before copying.
  update public.contacts set external_id = null where id = p_merge and k.external_id is null and m.external_id is not null;

  update public.contacts set
    first_name = coalesce(k.first_name, m.first_name),
    last_name = coalesce(k.last_name, m.last_name),
    full_name = coalesce(k.full_name, m.full_name),
    company = coalesce(k.company, m.company),
    email = coalesce(k.email, m.email),
    email_normalized = coalesce(k.email_normalized, m.email_normalized),
    phone = coalesce(k.phone, m.phone),
    phone_normalized = coalesce(k.phone_normalized, m.phone_normalized),
    address = coalesce(k.address, m.address),
    source = coalesce(k.source, m.source),
    assigned_to = coalesce(k.assigned_to, m.assigned_to),
    external_id = coalesce(k.external_id, m.external_id),
    needs_review = false,
    review_reason = null,
    archived_at = null,
    created_at = least(k.created_at, m.created_at),
    last_activity_at = greatest(k.last_activity_at, m.last_activity_at, now())
  where id = p_keep;

  update public.contacts set
    archived_at = coalesce(archived_at, now()),
    needs_review = false,
    review_reason = 'Merged into another contact'
  where id = p_merge;

  perform public.log_activity('contact.merged',
    format('Merged duplicate contact "%s" into this contact', coalesce(m.full_name, m.email, 'Unnamed contact')),
    'contact', p_keep, p_keep, null, me,
    jsonb_build_object('mergedContactId', p_merge, 'submissions', moved_subs, 'opportunities', moved_opps,
      'notes', moved_notes, 'emails', moved_jobs, 'enrollments', moved_enr));
  perform public.log_activity('contact.merged_away', 'Merged into another contact and archived', 'contact', p_merge, p_merge, null, me,
    jsonb_build_object('keptContactId', p_keep));
end $$;

-- ---------------------------------------------------------------------------
-- "Delete personal data": anonymize a contact while keeping business records.
-- Clears identifying fields on the contact and its form submissions, deletes notes
-- attached to the contact, cancels enrollments and unsent emails, archives it.
-- Opportunity rows and values are kept (renamed) for reporting.
-- activity_logs and email_messages are immutable by design and are retained.
-- ---------------------------------------------------------------------------
create or replace function public.anonymize_contact(p_contact_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); c public.contacts; e record; n_subs int; n_opps int;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into c from public.contacts where id = p_contact_id for update;
  if c.id is null then raise exception 'Contact not found' using errcode = 'P0001'; end if;
  if c.anonymized_at is not null then return; end if;

  for e in select id from public.automation_enrollments where contact_id = p_contact_id and status = 'active' loop
    perform public.cancel_enrollment(e.id, 'Personal data deleted', me);
  end loop;
  update public.email_jobs set status = 'canceled', status_reason = 'Personal data deleted', updated_at = now()
  where contact_id = p_contact_id and status = 'scheduled';

  update public.form_submissions set name = null, email = null, phone = null, address = null, message = null,
    referrer = null, utm = null, data = '{"anonymized":true}'::jsonb
  where contact_id = p_contact_id;
  get diagnostics n_subs = row_count;

  update public.opportunities set name = 'Anonymized contact' || coalesce(' — ' || nullif(service, ''), '')
  where contact_id = p_contact_id;
  get diagnostics n_opps = row_count;

  delete from public.notes where contact_id = p_contact_id;

  update public.contacts set first_name = null, last_name = null, full_name = 'Deleted contact', company = null,
    email = null, email_normalized = null, phone = null, phone_normalized = null, address = null, external_id = null,
    needs_review = false, review_reason = null,
    anonymized_at = now(), archived_at = coalesce(archived_at, now())
  where id = p_contact_id;

  perform public.log_activity('contact.anonymized', 'Personal data deleted for this contact', 'contact', p_contact_id, p_contact_id, null, me,
    jsonb_build_object('submissions', n_subs, 'opportunities', n_opps));
end $$;

-- ---------------------------------------------------------------------------
-- Pipeline stage helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_initial_stage(p_stage_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id(); s public.pipeline_stages;
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into s from public.pipeline_stages where id = p_stage_id and archived_at is null for update;
  if s.id is null then raise exception 'Stage not found' using errcode = 'P0001'; end if;
  if s.is_initial then return; end if;
  update public.pipeline_stages set is_initial = false where is_initial;
  update public.pipeline_stages set is_initial = true where id = p_stage_id;
  perform public.log_activity('pipeline.initial_stage_changed', format('New website inquiries now start in "%s"', s.name),
    'pipeline_stage', s.id, null, null, me);
end $$;

create or replace function public.reorder_stages(p_stage_ids uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id();
begin
  if me is null then raise exception 'not authorized' using errcode = '42501'; end if;
  update public.pipeline_stages s set position = x.ord
  from unnest(p_stage_ids) with ordinality as x(id, ord)
  where s.id = x.id and s.archived_at is null;
  perform public.log_activity('pipeline.reordered', 'Reordered pipeline stages', 'pipeline_stage', null, null, null, me);
end $$;

-- ---------------------------------------------------------------------------
-- Paginated list queries (SECURITY INVOKER: RLS applies to the caller)
-- ---------------------------------------------------------------------------
create or replace function public._crm_tsquery(q text) returns tsquery
language sql immutable as $$
  select case when x = '' then null else to_tsquery('simple', x) end
  from (select coalesce(array_to_string(array(
    select t || ':*' from (select regexp_replace(lower(w), '[^[:alnum:]]', '', 'g') as t from regexp_split_to_table(coalesce(q, ''), '\s+') w) s
    where t <> ''), ' & '), '') as x) z;
$$;

-- p: { q, source, assigned ('unassigned'|uuid), hasOpen (bool), archived (bool), needsReview (bool),
--      sort ('name'|'created'|'activity'), dir ('asc'|'desc'), limit, offset }
create or replace function public.crm_contacts_page(p jsonb)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare
  q text := nullif(trim(p->>'q'), '');
  tsq tsquery := public._crm_tsquery(p->>'q');
  digits text := nullif(regexp_replace(coalesce(p->>'q', ''), '\D', '', 'g'), '');
  v_sort text := coalesce(p->>'sort', 'created');
  v_asc boolean := coalesce(p->>'dir', 'desc') = 'asc';
  v_limit int := least(greatest(coalesce((p->>'limit')::int, 25), 1), 200);
  v_offset int := greatest(coalesce((p->>'offset')::int, 0), 0);
  r jsonb;
begin
  if not public.is_team_member() then raise exception 'not authorized' using errcode = '42501'; end if;
  with base as (
    select c.*,
      (select count(*) from public.opportunities o where o.contact_id = c.id and o.archived_at is null) as opportunity_count,
      (select count(*) from public.opportunities o where o.contact_id = c.id and o.archived_at is null and o.status = 'open') as open_count
    from public.contacts c
    where (case when coalesce((p->>'archived')::boolean, false) then c.archived_at is not null else c.archived_at is null end)
      and (not coalesce((p->>'needsReview')::boolean, false) or c.needs_review)
      and (p->>'source' is null or p->>'source' = '' or coalesce(nullif(c.source, ''), 'Unknown') = p->>'source')
      and (p->>'assigned' is null or p->>'assigned' = ''
           or (p->>'assigned' = 'unassigned' and c.assigned_to is null)
           or (p->>'assigned' <> 'unassigned' and c.assigned_to::text = p->>'assigned'))
      and (q is null
           or (tsq is not null and c.search @@ tsq)
           or c.full_name ilike '%' || q || '%'
           or c.email_normalized ilike '%' || lower(q) || '%'
           or c.company ilike '%' || q || '%'
           or (digits is not null and length(digits) >= 3 and c.phone_normalized like '%' || digits || '%'))
  ), filtered as (
    select * from base
    where (not coalesce((p->>'hasOpen')::boolean, false) or open_count > 0)
  ), ordered as (
    select f.*, row_number() over (order by
      case when v_sort = 'name' and v_asc then lower(coalesce(f.full_name, f.email, '')) end asc nulls last,
      case when v_sort = 'name' and not v_asc then lower(coalesce(f.full_name, f.email, '')) end desc nulls last,
      case when v_sort = 'activity' and v_asc then f.last_activity_at end asc,
      case when v_sort = 'activity' and not v_asc then f.last_activity_at end desc,
      case when v_sort = 'created' and v_asc then f.created_at end asc,
      case when v_sort not in ('name','activity') and not v_asc then f.created_at end desc,
      f.created_at desc, f.id) as rn
    from filtered f
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'full_name', full_name, 'first_name', first_name, 'last_name', last_name, 'company', company,
      'email', email, 'phone', phone, 'source', source, 'assigned_to', assigned_to,
      'created_at', created_at, 'last_activity_at', last_activity_at, 'needs_review', needs_review,
      'archived_at', archived_at, 'anonymized_at', anonymized_at,
      'opportunity_count', opportunity_count, 'open_count', open_count) order by rn)
      from ordered where rn > v_offset and rn <= v_offset + v_limit), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- p: { q, stageId, statuses (text[]), assigned ('unassigned'|uuid), source, from, to,
--      sort ('position'|'created'|'value'|'activity'|'name'), dir, limit, offset }
create or replace function public.crm_opportunities_page(p jsonb)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare
  q text := nullif(trim(p->>'q'), '');
  tsq tsquery := public._crm_tsquery(p->>'q');
  v_statuses text[] := coalesce((select array_agg(x) from jsonb_array_elements_text(p->'statuses') x), array['open']);
  v_sort text := coalesce(p->>'sort', 'position');
  v_asc boolean := coalesce(p->>'dir', 'desc') = 'asc';
  v_limit int := least(greatest(coalesce((p->>'limit')::int, 25), 1), 1000);
  v_offset int := greatest(coalesce((p->>'offset')::int, 0), 0);
  r jsonb;
begin
  if not public.is_team_member() then raise exception 'not authorized' using errcode = '42501'; end if;
  with filtered as (
    select o.*, c.full_name as contact_name, c.email as contact_email, c.phone as contact_phone
    from public.opportunities o
    left join public.contacts c on c.id = o.contact_id
    where o.archived_at is null
      and o.status = any (v_statuses)
      and (p->>'stageId' is null or p->>'stageId' = '' or o.stage_id::text = p->>'stageId')
      and (p->>'source' is null or p->>'source' = '' or coalesce(nullif(o.source, ''), 'Unknown') = p->>'source')
      and (p->>'assigned' is null or p->>'assigned' = ''
           or (p->>'assigned' = 'unassigned' and o.assigned_to is null)
           or (p->>'assigned' <> 'unassigned' and o.assigned_to::text = p->>'assigned'))
      and (p->>'from' is null or p->>'from' = '' or o.created_at >= (p->>'from')::timestamptz)
      and (p->>'to' is null or p->>'to' = '' or o.created_at < (p->>'to')::timestamptz)
      and (q is null
           or o.name ilike '%' || q || '%'
           or o.service ilike '%' || q || '%'
           or (tsq is not null and c.search @@ tsq)
           or c.full_name ilike '%' || q || '%'
           or c.email_normalized ilike '%' || lower(q) || '%')
  ), ordered as (
    select f.*, row_number() over (order by
      case when v_sort = 'name' and v_asc then lower(f.name) end asc,
      case when v_sort = 'name' and not v_asc then lower(f.name) end desc,
      case when v_sort = 'value' and v_asc then f.value_cents end asc,
      case when v_sort = 'value' and not v_asc then f.value_cents end desc,
      case when v_sort = 'activity' and v_asc then f.last_activity_at end asc,
      case when v_sort = 'activity' and not v_asc then f.last_activity_at end desc,
      case when v_sort = 'created' and v_asc then f.created_at end asc,
      case when v_sort = 'created' and not v_asc then f.created_at end desc,
      case when v_sort = 'position' then f.position end asc,
      f.created_at desc, f.id) as rn
    from filtered f
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'stages', coalesce((select jsonb_object_agg(stage_id, jsonb_build_object('count', n, 'valueCents', v)) from (
        select stage_id, count(*) as n, coalesce(sum(value_cents), 0) as v from filtered group by stage_id) s), '{}'::jsonb),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'name', name, 'value_cents', value_cents, 'service', service, 'stage_id', stage_id, 'status', status,
      'lost_reason', lost_reason, 'assigned_to', assigned_to, 'source', source, 'contact_id', contact_id,
      'contact_name', contact_name, 'contact_email', contact_email, 'contact_phone', contact_phone,
      'created_at', created_at, 'closed_at', closed_at, 'stage_changed_at', stage_changed_at,
      'last_activity_at', last_activity_at, 'position', position, 'needs_review', needs_review) order by rn)
      from ordered where rn > v_offset and rn <= v_offset + v_limit), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- Distinct lead sources across contacts and opportunities (for filters).
create or replace function public.crm_sources()
returns text[] language sql stable security invoker set search_path = public as $$
  select coalesce(array_agg(s order by s), '{}') from (
    select distinct coalesce(nullif(source, ''), 'Unknown') as s from public.contacts where public.is_team_member()
    union
    select distinct coalesce(nullif(source, ''), 'Unknown') from public.opportunities where public.is_team_member()
  ) x;
$$;

revoke execute on function public.merge_contacts(uuid, uuid) from public, anon;
revoke execute on function public.anonymize_contact(uuid) from public, anon;
revoke execute on function public.set_initial_stage(uuid) from public, anon;
revoke execute on function public.reorder_stages(uuid[]) from public, anon;
revoke execute on function public.crm_contacts_page(jsonb) from public, anon;
revoke execute on function public.crm_opportunities_page(jsonb) from public, anon;
revoke execute on function public.crm_sources() from public, anon;
grant execute on function public.merge_contacts(uuid, uuid) to authenticated, service_role;
grant execute on function public.anonymize_contact(uuid) to authenticated, service_role;
grant execute on function public.set_initial_stage(uuid) to authenticated, service_role;
grant execute on function public.reorder_stages(uuid[]) to authenticated, service_role;
grant execute on function public.crm_contacts_page(jsonb) to authenticated, service_role;
grant execute on function public.crm_opportunities_page(jsonb) to authenticated, service_role;
grant execute on function public.crm_sources() to authenticated, service_role;
grant execute on function public._crm_tsquery(text) to authenticated, service_role;
