-- Default operational data. Idempotent: only inserts when missing.
-- Never inserts customers, opportunities or other fictional business records.

-- Pipeline stages
insert into public.pipeline_stages (name, color, position, is_initial)
select * from (values
  ('New Lead', '#3b82f6', 1, true),
  ('Contacted', '#8b5cf6', 2, false),
  ('Property Visit Scheduled', '#f59e0b', 3, false),
  ('Quote Sent', '#0ea5e9', 4, false),
  ('Job Scheduled', '#10b981', 5, false),
  ('Job Completed', '#14b8a6', 6, false),
  ('Paid', '#22c55e', 7, false)
) v(name, color, position, is_initial)
where not exists (select 1 from public.pipeline_stages);

-- Helper to build TipTap documents in SQL
create or replace function public._p(variadic parts jsonb[]) returns jsonb language sql immutable as $$
  select jsonb_build_object('type','paragraph','content', to_jsonb(parts));
$$;
create or replace function public._t(txt text, marks text[] default null) returns jsonb language sql immutable as $$
  select case when marks is null then jsonb_build_object('type','text','text',txt)
              else jsonb_build_object('type','text','text',txt,'marks',(select jsonb_agg(jsonb_build_object('type',m)) from unnest(marks) m)) end;
$$;

do $$
declare
  t_confirm uuid; v_confirm uuid; t_notify uuid; v_notify uuid; a_id uuid; av_id uuid;
  confirm_doc jsonb; notify_doc jsonb;
begin
  if not exists (select 1 from public.email_templates where key = 'inquiry_confirmation') then
    confirm_doc := jsonb_build_object('type','doc','content', jsonb_build_array(
      jsonb_build_object('type','heading','attrs',jsonb_build_object('level',2),'content',jsonb_build_array(
        public._t('Hey {{contact.first_name}}, We Got Your Request! 🚀'))),
      public._p(public._t('We’ll be reaching out shortly, but if you’re serious about getting your property looking brand new, '),
                public._t('call us now at ', array['bold']),
                jsonb_build_object('type','text','text','{{business.phone}}','marks',jsonb_build_array(
                  jsonb_build_object('type','bold'),
                  jsonb_build_object('type','link','attrs',jsonb_build_object('href','tel:{{business.phone_digits}}')))),
                public._t(' to jump ahead of the line!', array['bold'])),
      public._p(public._t('Here’s What Happens Next:', array['bold'])),
      public._p(public._t('1️⃣ We’ll call you as soon as we’re available to confirm your request.')),
      public._p(public._t('2️⃣ We’ll schedule a time to come out and give you a free quote.')),
      public._p(public._t('3️⃣ Our team delivers flawless results, and you become another happy customer!')),
      public._p(public._t('Looking forward to connecting with you soon!')),
      public._p(public._t('~ The Garrett Webb Solutions Team', array['bold']))
    ));
    insert into public.email_templates (key, name, audience, category) values ('inquiry_confirmation', 'New Inquiry Confirmation', 'customer', 'transactional')
      returning id into t_confirm;
    insert into public.email_template_versions (template_id, version, subject, preheader, body_doc)
      values (t_confirm, 1, 'Thanks for Your Inquiry!', 'We got your request — here’s what happens next.', confirm_doc) returning id into v_confirm;
    update public.email_templates set current_version_id = v_confirm where id = t_confirm;

    insert into public.automations (key, name, status, trigger_type, trigger_form_key, allow_reenrollment, cancel_on_lost, cancel_on_archived)
      values ('inquiry_confirmation', 'New Inquiry Confirmation', 'active', 'form_submitted', null, true, false, true)
      returning id into a_id;
    insert into public.automation_versions (automation_id, version, steps)
      values (a_id, 1, jsonb_build_array(jsonb_build_object('id','step-1','type','email','templateId',t_confirm,'templateVersionId',v_confirm,'category','transactional')))
      returning id into av_id;
    update public.automations set current_version_id = av_id where id = a_id;
  end if;

  if not exists (select 1 from public.email_templates where key = 'internal_new_inquiry') then
    notify_doc := jsonb_build_object('type','doc','content', jsonb_build_array(
      public._p(public._t('A new inquiry has been submitted through the Garrett Webb Solutions website.')),
      public._p(public._t('Name: ', array['bold']), public._t('{{contact.name}}')),
      public._p(public._t('Email: ', array['bold']), public._t('{{contact.email}}')),
      public._p(public._t('Phone: ', array['bold']), public._t('{{contact.phone}}')),
      public._p(public._t('Requested Service: ', array['bold']), public._t('{{submission.service}}')),
      public._p(public._t('Property Address: ', array['bold']), public._t('{{submission.address}}')),
      public._p(public._t('Message: ', array['bold']), public._t('{{submission.message}}')),
      public._p(public._t('Submitted: ', array['bold']), public._t('{{submission.created_at}}')),
      public._p(public._t('Source: ', array['bold']), public._t('{{submission.source_page}}')),
      jsonb_build_object('type','emailButton','attrs',jsonb_build_object('label','Open lead in Garrett Webb Solutions','href','{{links.lead_url}}'))
    ));
    insert into public.email_templates (key, name, audience, category) values ('internal_new_inquiry', 'New Website Inquiry (team notification)', 'internal', 'transactional')
      returning id into t_notify;
    insert into public.email_template_versions (template_id, version, subject, body_doc, reply_to_customer)
      values (t_notify, 1, 'New Website Inquiry — {{contact.name}}', notify_doc, true) returning id into v_notify;
    update public.email_templates set current_version_id = v_notify where id = t_notify;

    insert into public.form_notification_settings (form_key, enabled, template_id) values
      ('quick_quote', true, t_notify), ('free_quote', true, t_notify)
    on conflict (form_key) do nothing;
  end if;
end $$;

drop function public._p(variadic jsonb[]);
drop function public._t(text, text[]);
