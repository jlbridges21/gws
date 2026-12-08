-- Garrett Webb Solutions platform — core schema
-- Conventions:
--   * UUID primary keys, timestamptz stored in UTC.
--   * Money is stored as integer cents (bigint).
--   * Every table has RLS enabled. Team members (is_team_member()) get access;
--     anon gets nothing except explicitly granted SECURITY DEFINER functions.
--   * Privileged workflows (lead capture, email queue, webhooks) run through
--     functions executed with the service role from server code only.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Team & access
-- ---------------------------------------------------------------------------
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  email text not null,
  full_name text,
  avatar_url text,
  status text not null default 'active' check (status in ('active','revoked')),
  invited_by uuid references public.team_members(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references public.team_members(id),
  last_sign_in_at timestamptz
);
create unique index team_members_email_key on public.team_members (lower(email));

create table public.team_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  status text not null default 'pending' check (status in ('pending','accepted','canceled','expired')),
  invited_by uuid references public.team_members(id),
  created_at timestamptz not null default now(),
  last_sent_at timestamptz,
  send_count int not null default 0,
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  accepted_member_id uuid references public.team_members(id)
);
create unique index team_invitations_pending_email on public.team_invitations (lower(email)) where status = 'pending';

-- Returns true when the current JWT belongs to an active team member.
-- Revoked members fail this check immediately, even with a live session.
create or replace function public.is_team_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.team_members
    where user_id = auth.uid() and status = 'active'
  );
$$;

create or replace function public.current_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.team_members where user_id = auth.uid() and status = 'active';
$$;

-- ---------------------------------------------------------------------------
-- Operational business settings (NOT versioned with the website)
-- ---------------------------------------------------------------------------
create table public.business_settings (
  id int primary key default 1 check (id = 1),
  timezone text not null default 'America/Chicago',
  sender_name text not null default 'Garrett Webb Solutions',
  sender_email text,                       -- must be on a Resend-verified domain
  default_reply_to text,
  mailing_address text,                    -- private; used in promotional email footers
  email_sending_enabled boolean not null default false,  -- master switch for live delivery
  ga_measurement_id text check (ga_measurement_id is null or ga_measurement_id ~ '^G-[A-Z0-9]{4,16}$'),
  gsc_verification text,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.team_members(id)
);
insert into public.business_settings (id) values (1) on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Website versions (CMS)
-- content is a schema-validated JSONB snapshot (see src/content/schema.ts).
-- ---------------------------------------------------------------------------
create table public.website_versions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  kind text not null check (kind in ('draft','snapshot')),
  -- drafts: 'draft' | 'archived' ; snapshots: 'published' (immutable)
  status text not null check (status in ('draft','archived','published')),
  content jsonb not null,
  schema_version int not null,
  revision int not null default 1,
  source_version_id uuid references public.website_versions(id),
  published_snapshot_id uuid references public.website_versions(id),
  version_number int,                       -- sequential for snapshots
  created_at timestamptz not null default now(),
  created_by uuid references public.team_members(id),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.team_members(id),
  published_at timestamptz,
  published_by uuid references public.team_members(id),
  archived_at timestamptz,
  check ((kind = 'snapshot') = (status = 'published'))
);
create unique index website_versions_snapshot_number on public.website_versions (version_number) where kind = 'snapshot';
create index website_versions_status on public.website_versions (status, updated_at desc);

-- Published snapshots are immutable.
create or replace function public.protect_snapshots() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' and old.kind = 'snapshot' then
    raise exception 'Published website versions cannot be deleted';
  end if;
  if tg_op = 'UPDATE' and old.kind = 'snapshot' then
    if new.content is distinct from old.content or new.kind is distinct from old.kind
       or new.status is distinct from old.status or new.schema_version is distinct from old.schema_version then
      raise exception 'Published website versions are immutable';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger website_versions_protect before update or delete on public.website_versions
  for each row execute function public.protect_snapshots();

-- Single-row atomic pointer to the live version.
create table public.site_state (
  id int primary key default 1 check (id = 1),
  active_version_id uuid references public.website_versions(id),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.team_members(id)
);
insert into public.site_state (id) values (1) on conflict do nothing;

create table public.website_publications (
  id uuid primary key default gen_random_uuid(),
  action text not null check (action in ('publish','restore','initial')),
  version_id uuid not null references public.website_versions(id),
  previous_version_id uuid references public.website_versions(id),
  source_draft_id uuid references public.website_versions(id),
  actor_id uuid references public.team_members(id),
  created_at timestamptz not null default now()
);

create table public.redirects (
  id uuid primary key default gen_random_uuid(),
  source_path text not null unique check (source_path ~ '^/[^?#\s]*$'),
  destination text not null,
  permanent boolean not null default true,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references public.team_members(id),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Media
-- ---------------------------------------------------------------------------
create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('upload','bundled')),
  storage_path text unique,          -- immutable object key for uploads (never overwritten)
  url text not null,                 -- public URL (bundled: /site-assets/...)
  filename text not null,
  title text not null,
  alt_text text not null default '',
  mime_type text not null,
  size_bytes bigint,
  width int,
  height int,
  created_at timestamptz not null default now(),
  created_by uuid references public.team_members(id),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index media_assets_title on public.media_assets using gin (to_tsvector('simple', title || ' ' || filename));

-- ---------------------------------------------------------------------------
-- CRM
-- ---------------------------------------------------------------------------
create table public.pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  color text not null default '#64748b' check (color ~ '^#[0-9a-fA-F]{6}$'),
  position int not null,
  is_initial boolean not null default false,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);
create unique index pipeline_stages_initial on public.pipeline_stages (is_initial) where is_initial and archived_at is null;

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  first_name text,
  last_name text,
  full_name text,
  company text,
  email text,
  email_normalized text,
  phone text,
  phone_normalized text,
  address text,
  source text,
  assigned_to uuid references public.team_members(id),
  external_id text,
  needs_review boolean not null default false,
  review_reason text,
  archived_at timestamptz,
  anonymized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  import_batch_id uuid,
  search tsvector generated always as (
    to_tsvector('simple', coalesce(full_name,'') || ' ' || coalesce(company,'') || ' ' || coalesce(email,'') || ' ' || coalesce(phone_normalized,'') || ' ' || coalesce(address,''))
  ) stored
);
create index contacts_email_norm on public.contacts (email_normalized) where archived_at is null and anonymized_at is null;
create index contacts_phone_norm on public.contacts (phone_normalized) where archived_at is null and anonymized_at is null;
create index contacts_created on public.contacts (created_at desc);
create index contacts_last_activity on public.contacts (last_activity_at desc);
create index contacts_search on public.contacts using gin (search);
create unique index contacts_external_id on public.contacts (external_id) where external_id is not null;

create table public.form_submissions (
  id uuid primary key default gen_random_uuid(),
  form_key text not null,
  idempotency_key text not null unique,
  contact_id uuid references public.contacts(id),
  opportunity_id uuid,
  data jsonb not null,                -- complete original submission (stable field ids)
  form_snapshot jsonb,                -- labels at submission time
  name text, email text, phone text, address text, service text, message text,
  source_page text, referrer text, utm jsonb,
  match_status text not null default 'new_contact' check (match_status in ('new_contact','matched','conflict','manual')),
  conflict_contact_ids uuid[],
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);
create index form_submissions_created on public.form_submissions (created_at desc);
create index form_submissions_contact on public.form_submissions (contact_id);
create index form_submissions_form on public.form_submissions (form_key, created_at desc);

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references public.contacts(id),
  name text not null check (length(name) between 1 and 200),
  value_cents bigint not null default 0 check (value_cents >= 0),
  service text,
  stage_id uuid not null references public.pipeline_stages(id),
  status text not null default 'open' check (status in ('open','won','lost')),
  lost_reason text,
  assigned_to uuid references public.team_members(id),
  source text,
  submission_id uuid references public.form_submissions(id),
  external_id text,
  needs_review boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  stage_changed_at timestamptz not null default now(),
  closed_at timestamptz,
  archived_at timestamptz,
  last_activity_at timestamptz not null default now(),
  import_batch_id uuid,
  position double precision not null default 0
);
alter table public.form_submissions add constraint form_submissions_opportunity_fk foreign key (opportunity_id) references public.opportunities(id);
create unique index opportunities_external_id on public.opportunities (external_id) where external_id is not null;
create unique index opportunities_submission on public.opportunities (submission_id) where submission_id is not null;
create index opportunities_stage on public.opportunities (stage_id, status) where archived_at is null;
create index opportunities_contact on public.opportunities (contact_id);
create index opportunities_created on public.opportunities (created_at desc);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references public.contacts(id),
  opportunity_id uuid references public.opportunities(id),
  body text not null check (length(body) between 1 and 10000),
  author_id uuid references public.team_members(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  edited boolean not null default false,
  check (contact_id is not null or opportunity_id is not null)
);
create index notes_contact on public.notes (contact_id, created_at desc);
create index notes_opportunity on public.notes (opportunity_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Forms (definitions live in website content; these are operational settings)
-- ---------------------------------------------------------------------------
create table public.email_templates (
  id uuid primary key default gen_random_uuid(),
  key text unique,
  name text not null,
  audience text not null check (audience in ('customer','internal')),
  category text not null default 'transactional' check (category in ('transactional','promotional')),
  current_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Immutable template versions. body_doc is the TipTap JSON document.
create table public.email_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.email_templates(id),
  version int not null,
  subject text not null check (length(subject) between 1 and 300),
  preheader text,
  body_doc jsonb not null,
  sender_name text,
  reply_to text,          -- explicit address, or null for default
  reply_to_customer boolean not null default false, -- internal notifications only
  created_at timestamptz not null default now(),
  created_by uuid references public.team_members(id),
  unique (template_id, version)
);
alter table public.email_templates add constraint email_templates_current_fk foreign key (current_version_id) references public.email_template_versions(id);
create or replace function public.protect_template_versions() returns trigger language plpgsql as $$
begin raise exception 'Email template versions are immutable'; end $$;
create trigger email_template_versions_immutable before update or delete on public.email_template_versions
  for each row execute function public.protect_template_versions();

create table public.form_notification_settings (
  form_key text primary key,
  enabled boolean not null default true,
  template_id uuid not null references public.email_templates(id),
  updated_at timestamptz not null default now()
);

create table public.form_notification_recipients (
  id uuid primary key default gen_random_uuid(),
  form_key text not null references public.form_notification_settings(form_key) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  name text,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index form_notification_recipients_unique on public.form_notification_recipients (form_key, lower(email));

-- ---------------------------------------------------------------------------
-- Automations
-- ---------------------------------------------------------------------------
create table public.automations (
  id uuid primary key default gen_random_uuid(),
  key text unique,
  name text not null check (length(name) between 1 and 120),
  status text not null default 'draft' check (status in ('draft','active','disabled','archived')),
  trigger_type text not null check (trigger_type in ('form_submitted','stage_entered','manual')),
  trigger_form_key text,            -- null = any eligible form
  trigger_stage_id uuid references public.pipeline_stages(id),
  allow_reenrollment boolean not null default false,
  cancel_on_stage_ids uuid[] not null default '{}',
  cancel_on_won boolean not null default false,
  cancel_on_lost boolean not null default true,
  cancel_on_archived boolean not null default true,
  current_version_id uuid,
  created_at timestamptz not null default now(),
  created_by uuid references public.team_members(id),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.team_members(id),
  check (trigger_type <> 'stage_entered' or trigger_stage_id is not null)
);

-- steps: [{ "id": "...", "type": "email", "templateVersionId": uuid, "templateId": uuid, "category": "transactional" }
--         { "id": "...", "type": "wait", "amount": 2, "unit": "days" }]
create table public.automation_versions (
  id uuid primary key default gen_random_uuid(),
  automation_id uuid not null references public.automations(id),
  version int not null,
  steps jsonb not null,
  created_at timestamptz not null default now(),
  created_by uuid references public.team_members(id),
  unique (automation_id, version)
);
alter table public.automations add constraint automations_current_fk foreign key (current_version_id) references public.automation_versions(id);
create trigger automation_versions_immutable before update or delete on public.automation_versions
  for each row execute function public.protect_template_versions();

create table public.automation_enrollments (
  id uuid primary key default gen_random_uuid(),
  automation_id uuid not null references public.automations(id),
  automation_version_id uuid not null references public.automation_versions(id),
  contact_id uuid not null references public.contacts(id),
  opportunity_id uuid references public.opportunities(id),
  submission_id uuid references public.form_submissions(id),
  event_key text not null,                 -- idempotency key of the triggering event
  trigger_type text not null,
  status text not null default 'active' check (status in ('active','completed','canceled')),
  cancel_reason text,
  canceled_at timestamptz,
  canceled_by uuid references public.team_members(id),
  enrolled_by uuid references public.team_members(id),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (automation_id, event_key)
);
create index automation_enrollments_contact on public.automation_enrollments (contact_id);
create index automation_enrollments_opp on public.automation_enrollments (opportunity_id) where status = 'active';

-- ---------------------------------------------------------------------------
-- Email queue & history
-- ---------------------------------------------------------------------------
create table public.email_jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('notification','automation','test','invitation','manual')),
  idempotency_key text not null unique,
  status text not null default 'scheduled' check (status in
    ('scheduled','processing','sent','delivered','failed','bounced','complained','canceled','suppressed','unconfirmed')),
  category text not null default 'transactional' check (category in ('transactional','promotional')),
  to_email text not null,
  to_name text,
  scheduled_for timestamptz not null default now(),
  attempts int not null default 0,
  max_attempts int not null default 5,
  locked_until timestamptz,
  first_attempt_at timestamptz,
  last_error text,
  status_reason text,
  template_version_id uuid references public.email_template_versions(id),
  context jsonb not null default '{}',     -- ids needed to resolve merge fields at send time
  contact_id uuid references public.contacts(id),
  opportunity_id uuid references public.opportunities(id),
  submission_id uuid references public.form_submissions(id),
  enrollment_id uuid references public.automation_enrollments(id),
  automation_id uuid references public.automations(id),
  step_index int,
  form_key text,
  provider_message_id text,
  sent_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.team_members(id)
);
create index email_jobs_due on public.email_jobs (scheduled_for) where status = 'scheduled';
create index email_jobs_stuck on public.email_jobs (locked_until) where status = 'processing';
create index email_jobs_contact on public.email_jobs (contact_id, created_at desc);
create index email_jobs_enrollment on public.email_jobs (enrollment_id);
create index email_jobs_created on public.email_jobs (created_at desc);
create unique index email_jobs_provider_id on public.email_jobs (provider_message_id) where provider_message_id is not null;

-- Immutable snapshot of exactly what was submitted to the provider.
create table public.email_messages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.email_jobs(id),
  from_name text not null,
  from_email text not null,
  to_email text not null,
  reply_to text,
  subject text not null,
  preheader text,
  html text not null,
  text_body text not null,
  headers jsonb not null default '{}',
  merge_context jsonb not null default '{}',
  template_version_id uuid references public.email_template_versions(id),
  created_at timestamptz not null default now()
);
create trigger email_messages_immutable before update or delete on public.email_messages
  for each row execute function public.protect_template_versions();

create table public.email_delivery_events (
  id uuid primary key default gen_random_uuid(),
  provider_event_id text not null unique,
  event_type text not null,
  provider_message_id text,
  job_id uuid references public.email_jobs(id),
  occurred_at timestamptz,
  payload jsonb not null,
  received_at timestamptz not null default now()
);
create index email_delivery_events_job on public.email_delivery_events (job_id, occurred_at);

create table public.email_suppressions (
  id uuid primary key default gen_random_uuid(),
  email_normalized text not null,
  scope text not null check (scope in ('promotional','all')),
  reason text not null check (reason in ('unsubscribe','bounce','complaint','manual')),
  contact_id uuid references public.contacts(id),
  note text,
  created_at timestamptz not null default now(),
  created_by uuid references public.team_members(id),
  unique (email_normalized, scope)
);

-- ---------------------------------------------------------------------------
-- Operations
-- ---------------------------------------------------------------------------
create table public.activity_logs (
  id bigint generated always as identity primary key,
  type text not null,
  entity_type text,
  entity_id uuid,
  contact_id uuid,
  opportunity_id uuid,
  actor_type text not null default 'system' check (actor_type in ('user','system','visitor')),
  actor_id uuid references public.team_members(id),
  summary text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_logs_created on public.activity_logs (created_at desc);
create index activity_logs_contact on public.activity_logs (contact_id, created_at desc) where contact_id is not null;
create index activity_logs_opp on public.activity_logs (opportunity_id, created_at desc) where opportunity_id is not null;
create index activity_logs_entity on public.activity_logs (entity_type, entity_id, created_at desc);
create or replace function public.protect_activity() returns trigger language plpgsql as $$
begin raise exception 'Activity history is append-only'; end $$;
create trigger activity_logs_append_only before update or delete on public.activity_logs
  for each row execute function public.protect_activity();

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('contacts','opportunities')),
  filename text,
  status text not null default 'completed' check (status in ('running','completed','failed')),
  total_rows int not null default 0,
  created_count int not null default 0,
  updated_count int not null default 0,
  skipped_count int not null default 0,
  error_count int not null default 0,
  mapping jsonb,
  created_by uuid references public.team_members(id),
  created_at timestamptz not null default now()
);
create table public.import_errors (
  id bigint generated always as identity primary key,
  batch_id uuid not null references public.import_batches(id) on delete cascade,
  row_number int not null,
  raw jsonb not null,
  error text not null
);
alter table public.contacts add constraint contacts_import_fk foreign key (import_batch_id) references public.import_batches(id);
alter table public.opportunities add constraint opportunities_import_fk foreign key (import_batch_id) references public.import_batches(id);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);

-- Atomic fixed-window rate limiter usable across serverless instances.
create or replace function public.rate_limit_hit(p_key text, p_window_seconds int, p_max int)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n int;
begin
  insert into public.rate_limits (key, window_start, hits) values (p_key, w, 1)
  on conflict (key, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into n;
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return n <= p_max;
end $$;

-- updated_at helper
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['team_members','business_settings','contacts','opportunities','notes','email_templates',
    'automations','email_jobs','media_assets','redirects','form_notification_settings'] loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;
