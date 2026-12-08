-- Where is a media asset used? Checked before deletion so published/restorable
-- website versions, drafts and retained sent-email snapshots never lose images.
create or replace function public.media_usage(p_media_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a public.media_assets; r jsonb;
begin
  if not public.is_team_member() then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into a from public.media_assets where id = p_media_id;
  if a.id is null then return null; end if;
  select jsonb_build_object(
    'live', exists (select 1 from public.site_state s join public.website_versions v on v.id = s.active_version_id
                    where position(a.url in v.content::text) > 0 or position(a.id::text in v.content::text) > 0),
    'drafts', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name)), '[]') from public.website_versions v
               where v.kind = 'draft' and v.status = 'draft' and (position(a.url in v.content::text) > 0 or position(a.id::text in v.content::text) > 0)),
    'snapshots', (select count(*) from public.website_versions v
               where v.kind = 'snapshot' and (position(a.url in v.content::text) > 0 or position(a.id::text in v.content::text) > 0)),
    'emails', (select count(*) from public.email_messages m where position(a.url in m.html) > 0)
              + (select count(*) from public.email_template_versions t where position(a.url in t.body_doc::text) > 0)
  ) into r;
  return r;
end $$;
grant execute on function public.media_usage(uuid) to authenticated, service_role;
