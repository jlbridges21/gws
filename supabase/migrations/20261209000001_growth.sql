-- Growth features: revenue goal, Google review link, connector settings, encrypted secrets,
-- reporting helpers, and ready-made (OFF by default) follow-up automations.
-- Idempotent where practical.

alter table public.business_settings
  add column if not exists annual_revenue_goal_cents bigint check (annual_revenue_goal_cents is null or annual_revenue_goal_cents >= 0),
  add column if not exists google_review_url text check (google_review_url is null or google_review_url ~ '^https://'),
  add column if not exists speed_to_lead_minutes int not null default 60 check (speed_to_lead_minutes between 5 and 1440);

-- Non-secret configuration for each connector (IDs, phone numbers, on/off).
create table if not exists public.integration_settings (
  key text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  enabled boolean not null default false,
  config jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.team_members(id)
);
alter table public.integration_settings enable row level security;
alter table public.integration_settings force row level security;
revoke all on public.integration_settings from anon;
drop policy if exists team_select on public.integration_settings;
drop policy if exists team_insert on public.integration_settings;
drop policy if exists team_update on public.integration_settings;
create policy team_select on public.integration_settings for select to authenticated using (public.is_team_member());
create policy team_insert on public.integration_settings for insert to authenticated with check (public.is_team_member());
create policy team_update on public.integration_settings for update to authenticated using (public.is_team_member()) with check (public.is_team_member());

-- Secrets pasted in Settings (API keys, tokens, webhook URLs). AES-256-GCM ciphertext,
-- encrypted by the server. No policies: only the service role can read or write.
create table if not exists public.integration_secrets (
  name text primary key check (name ~ '^[A-Z0-9_]{2,60}$'),
  ciphertext text not null,
  last4 text,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.team_members(id)
);
alter table public.integration_secrets enable row level security;
alter table public.integration_secrets force row level security;
revoke all on public.integration_secrets from anon, authenticated;

-- Public website needs only the tracking IDs (never secrets).
create or replace function public.get_public_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'gaMeasurementId', b.ga_measurement_id,
    'gscVerification', b.gsc_verification,
    'timezone', b.timezone,
    'googleReviewUrl', b.google_review_url,
    'googleAds', (select case when enabled then jsonb_build_object('conversionId', config->>'conversionId', 'leadLabel', config->>'leadLabel', 'callLabel', config->>'callLabel') end from public.integration_settings where key = 'google_ads'),
    'metaPixelId', (select case when enabled then config->>'pixelId' end from public.integration_settings where key = 'meta_pixel')
  ) from public.business_settings b where b.id = 1;
$$;
grant execute on function public.get_public_settings() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Reporting helpers (team members only)
-- ---------------------------------------------------------------------------
-- Won revenue by service and by lead source for a period, plus close rates per source.
create or replace function public.revenue_breakdown(p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_team_member() then raise exception 'not authorized' using errcode = '42501'; end if;
  select jsonb_build_object(
    'byService', (select coalesce(jsonb_agg(x order by x.value_cents desc), '[]') from (
      select coalesce(nullif(trim(service), ''), 'Other') as label, count(*) as count, coalesce(sum(value_cents), 0) as value_cents
      from public.opportunities where status = 'won' and archived_at is null and closed_at >= p_from and closed_at < p_to group by 1) x),
    'bySource', (select coalesce(jsonb_agg(x order by x.leads desc), '[]') from (
      select coalesce(nullif(trim(source), ''), 'Unknown') as label,
        count(*) as leads,
        count(*) filter (where status = 'won') as won,
        count(*) filter (where status = 'lost') as lost,
        coalesce(sum(value_cents) filter (where status = 'won'), 0) as value_cents
      from public.opportunities where archived_at is null and created_at >= p_from and created_at < p_to group by 1) x),
    'avgJobCents', (select coalesce(round(avg(value_cents)), 0) from public.opportunities where status = 'won' and archived_at is null and value_cents > 0 and closed_at >= p_from and closed_at < p_to),
    'yearWonCents', (select coalesce(sum(value_cents), 0) from public.opportunities where status = 'won' and archived_at is null
                      and closed_at >= date_trunc('year', now() at time zone (select timezone from public.business_settings where id = 1)) at time zone (select timezone from public.business_settings where id = 1))
  ) into r;
  return r;
end $$;
grant execute on function public.revenue_breakdown(timestamptz, timestamptz) to authenticated, service_role;

-- Leads still sitting in the first stage (not yet contacted), oldest first.
create or replace function public.uncontacted_leads(p_limit int default 8)
returns table (opportunity_id uuid, contact_id uuid, name text, service text, phone text, email text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_team_member() then raise exception 'not authorized' using errcode = '42501'; end if;
  return query
  select o.id, o.contact_id, coalesce(c.full_name, o.name), o.service, c.phone, c.email, o.created_at
  from public.opportunities o
  join public.pipeline_stages s on s.id = o.stage_id and s.is_initial
  left join public.contacts c on c.id = o.contact_id
  where o.status = 'open' and o.archived_at is null
  order by o.created_at asc
  limit p_limit;
end $$;
grant execute on function public.uncontacted_leads(int) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Ready-made automations (created OFF; the team turns them on when ready)
-- ---------------------------------------------------------------------------
create or replace function public._p2(variadic parts jsonb[]) returns jsonb language sql immutable as $$
  select jsonb_build_object('type','paragraph','content', to_jsonb(parts));
$$;
create or replace function public._t2(txt text, marks text[] default null) returns jsonb language sql immutable as $$
  select case when marks is null then jsonb_build_object('type','text','text',txt)
              else jsonb_build_object('type','text','text',txt,'marks',(select jsonb_agg(jsonb_build_object('type',m)) from unnest(marks) m)) end;
$$;

do $$
declare
  st_quote uuid; st_sched uuid; st_done uuid; st_paid uuid;
  t1 uuid; v1 uuid; t2 uuid; v2 uuid; a uuid; av uuid;
  btn_quote jsonb := jsonb_build_object('type','emailButton','attrs',jsonb_build_object('label','Call 662.584.6019','href','tel:{{business.phone_digits}}'));
begin
  select id into st_quote from public.pipeline_stages where name = 'Quote Sent' and archived_at is null limit 1;
  select id into st_sched from public.pipeline_stages where name = 'Job Scheduled' and archived_at is null limit 1;
  select id into st_done from public.pipeline_stages where name = 'Job Completed' and archived_at is null limit 1;
  select id into st_paid from public.pipeline_stages where name = 'Paid' and archived_at is null limit 1;

  -- 1. Quote follow-up: two friendly nudges after a quote goes out; stops when scheduled/won/lost.
  if st_quote is not null and not exists (select 1 from public.automations where key = 'quote_follow_up') then
    insert into public.email_templates (key, name, audience, category) values ('quote_follow_up_1', 'Quote follow-up #1', 'customer', 'transactional') returning id into t1;
    insert into public.email_template_versions (template_id, version, subject, preheader, body_doc) values (t1, 1,
      'Any questions about your quote, {{contact.first_name}}?', 'We’re happy to walk through it with you.',
      jsonb_build_object('type','doc','content', jsonb_build_array(
        public._p2(public._t2('Hi {{contact.first_name}},')),
        public._p2(public._t2('Just checking in on the quote we sent over. If you have any questions about the price, the process, or timing, we’re happy to walk through it.')),
        public._p2(public._t2('When you’re ready, just reply to this email or give us a call and we’ll get you on the schedule.')),
        btn_quote,
        public._p2(public._t2('Thanks!', array['bold'])), public._p2(public._t2('The Garrett Webb Solutions Team'))))) returning id into v1;
    update public.email_templates set current_version_id = v1 where id = t1;
    insert into public.email_templates (key, name, audience, category) values ('quote_follow_up_2', 'Quote follow-up #2', 'customer', 'transactional') returning id into t2;
    insert into public.email_template_versions (template_id, version, subject, preheader, body_doc) values (t2, 1,
      'Still want that fresh, clean look?', 'Our schedule fills up fast — let’s save you a spot.',
      jsonb_build_object('type','doc','content', jsonb_build_array(
        public._p2(public._t2('Hi {{contact.first_name}},')),
        public._p2(public._t2('We wanted to follow up one last time on your quote. Our schedule fills up quickly, so if you’d like to get on the calendar, now’s a great time.')),
        public._p2(public._t2('If now isn’t the right time, no problem at all — just let us know and we won’t keep bugging you.')),
        btn_quote,
        public._p2(public._t2('~ The Garrett Webb Solutions Team', array['bold']))))) returning id into v2;
    update public.email_templates set current_version_id = v2 where id = t2;
    insert into public.automations (key, name, status, trigger_type, trigger_stage_id, allow_reenrollment, cancel_on_stage_ids, cancel_on_won, cancel_on_lost, cancel_on_archived)
      values ('quote_follow_up', 'Quote follow-up', 'draft', 'stage_entered', st_quote, true, array_remove(array[st_sched, st_done, st_paid], null), true, true, true) returning id into a;
    insert into public.automation_versions (automation_id, version, steps) values (a, 1, jsonb_build_array(
      jsonb_build_object('id','wait-1','type','wait','amount',2,'unit','days'),
      jsonb_build_object('id','email-1','type','email','templateId',t1,'templateVersionId',v1,'category','transactional'),
      jsonb_build_object('id','wait-2','type','wait','amount',4,'unit','days'),
      jsonb_build_object('id','email-2','type','email','templateId',t2,'templateVersionId',v2,'category','transactional'))) returning id into av;
    update public.automations set current_version_id = av where id = a;
  end if;

  -- 2. Review request: ask happy customers for a Google review after the job is completed.
  if st_done is not null and not exists (select 1 from public.automations where key = 'review_request') then
    insert into public.email_templates (key, name, audience, category) values ('review_request', 'Google review request', 'customer', 'transactional') returning id into t1;
    insert into public.email_template_versions (template_id, version, subject, preheader, body_doc) values (t1, 1,
      'How did we do, {{contact.first_name}}?', 'It takes 30 seconds and means the world to a local business.',
      jsonb_build_object('type','doc','content', jsonb_build_array(
        public._p2(public._t2('Hi {{contact.first_name}},')),
        public._p2(public._t2('Thank you for choosing Garrett Webb Solutions! We hope you love how everything turned out.')),
        public._p2(public._t2('As a local, family-run business, reviews are how neighbors find us. If you were happy with our work, would you take 30 seconds to leave a quick review on Google?')),
        jsonb_build_object('type','emailButton','attrs',jsonb_build_object('label','Leave a Google review ⭐','href','{{business.review_url}}')),
        public._p2(public._t2('If anything wasn’t perfect, just reply to this email — we’ll make it right.')),
        public._p2(public._t2('~ Will, Holt and the Garrett Webb Solutions Team', array['bold']))))) returning id into v1;
    update public.email_templates set current_version_id = v1 where id = t1;
    insert into public.automations (key, name, status, trigger_type, trigger_stage_id, allow_reenrollment, cancel_on_lost, cancel_on_archived)
      values ('review_request', 'Google review request', 'draft', 'stage_entered', st_done, false, true, true) returning id into a;
    insert into public.automation_versions (automation_id, version, steps) values (a, 1, jsonb_build_array(
      jsonb_build_object('id','wait-1','type','wait','amount',3,'unit','hours'),
      jsonb_build_object('id','email-1','type','email','templateId',t1,'templateVersionId',v1,'category','transactional'))) returning id into av;
    update public.automations set current_version_id = av where id = a;
  end if;

  -- 3. Annual cleaning reminder: brings past customers back each year (promotional: includes unsubscribe).
  if st_paid is not null and not exists (select 1 from public.automations where key = 'annual_reminder') then
    insert into public.email_templates (key, name, audience, category) values ('annual_reminder', 'Annual cleaning reminder', 'customer', 'promotional') returning id into t1;
    insert into public.email_template_versions (template_id, version, subject, preheader, body_doc) values (t1, 1,
      'It’s been about a year — time for a refresh?', 'Mississippi weather is tough on exteriors. Let’s keep yours looking new.',
      jsonb_build_object('type','doc','content', jsonb_build_array(
        public._p2(public._t2('Hi {{contact.first_name}},')),
        public._p2(public._t2('It’s been about a year since we cleaned your property. Between the humidity, pollen and red clay, North Mississippi exteriors usually need a refresh about once a year to stay looking new.')),
        public._p2(public._t2('As a returning customer, you’ll go straight to the front of the line. Reply to this email or call us to get on the schedule.')),
        btn_quote,
        public._p2(public._t2('~ The Garrett Webb Solutions Team', array['bold']))))) returning id into v1;
    update public.email_templates set current_version_id = v1 where id = t1;
    insert into public.automations (key, name, status, trigger_type, trigger_stage_id, allow_reenrollment, cancel_on_lost, cancel_on_archived)
      values ('annual_reminder', 'Annual cleaning reminder', 'draft', 'stage_entered', st_paid, true, false, true) returning id into a;
    insert into public.automation_versions (automation_id, version, steps) values (a, 1, jsonb_build_array(
      jsonb_build_object('id','wait-1','type','wait','amount',335,'unit','days'),
      jsonb_build_object('id','email-1','type','email','templateId',t1,'templateVersionId',v1,'category','promotional'))) returning id into av;
    update public.automations set current_version_id = av where id = a;
  end if;
end $$;

drop function public._p2(variadic jsonb[]);
drop function public._t2(text, text[]);
