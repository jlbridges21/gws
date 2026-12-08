import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Mail, Phone } from 'lucide-react';
import { z } from 'zod';
import { ActivityTimeline } from '@/components/admin/activity-timeline';
import { InfoRow, Panel, Pill, StageDot, StatusBadge } from '@/components/crm/bits';
import { EmailHistory } from '@/components/crm/email-history';
import { EnrollmentsPanel } from '@/components/crm/enrollments-panel';
import { NotesPanel } from '@/components/crm/notes-panel';
import { OpportunityDetailsForm, StageSelect, StatusControls } from '@/components/crm/opportunity-controls';
import { SubmissionList, type SubmissionRow } from '@/components/crm/submission-list';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getActiveMembers, getAllMembers, getBusinessTimezone, getStages } from '@/lib/crm/queries';
import { loadActivity, loadAutomationOptions, loadEmailHistory, loadEnrollments, loadNotes, signSubmissionFiles } from '@/lib/crm/detail';
import { memberMapOf } from '@/lib/crm/labels';
import { contactDisplayName } from '@/lib/crm/types';
import { formatDate, formatDateTime, formatMoney, formatRelative } from '@/lib/format';
import { displayPhone, telHref } from '@/lib/phone';

export const metadata: Metadata = { title: 'Opportunity' };

export default async function OpportunityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await requireMember();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data: o } = await supabase.from('opportunities').select('*').eq('id', id).maybeSingle();
  if (!o) notFound();
  const allMembers = await getAllMembers();

  const [tz, stages, members, contactRes, subRes, dupRes, automations, notes, emails, enrollments, activity] = await Promise.all([
    getBusinessTimezone(),
    getStages(),
    getActiveMembers(),
    o.contact_id ? supabase.from('contacts').select('id, full_name, first_name, last_name, email, phone, archived_at, anonymized_at').eq('id', o.contact_id).maybeSingle() : Promise.resolve({ data: null }),
    o.submission_id
      ? supabase.from('form_submissions').select('id, form_key, data, form_snapshot, source_page, referrer, utm, match_status, is_test, created_at, opportunity_id').eq('id', o.submission_id).maybeSingle()
      : Promise.resolve({ data: null }),
    o.contact_id
      ? supabase.from('opportunities').select('id, name, value_cents, created_at, stage_id').eq('contact_id', o.contact_id).eq('status', 'open').is('archived_at', null).neq('id', id).order('created_at', { ascending: false }).limit(10)
      : Promise.resolve({ data: [] as { id: string; name: string; value_cents: number; created_at: string; stage_id: string }[] }),
    loadAutomationOptions(supabase),
    loadNotes(supabase, { opportunityId: id }, allMembers),
    loadEmailHistory(supabase, { opportunityId: id }),
    loadEnrollments(supabase, { opportunityId: id }),
    loadActivity(supabase, { opportunityId: id }),
  ]);
  const contact = contactRes.data;
  const submission = subRes.data;
  const fileUrls = submission ? await signSubmissionFiles([submission.data]) : {};
  const duplicates = dupRes.data ?? [];
  const stageById = new Map(stages.map((s) => [s.id, s]));
  let stage = stageById.get(o.stage_id);
  if (!stage) {
    const { data: archivedStage } = await supabase.from('pipeline_stages').select('id, name, color, position, is_initial').eq('id', o.stage_id).maybeSingle();
    stage = archivedStage ?? undefined;
  }
  const archived = !!o.archived_at;
  const tel = telHref(contact?.phone);
  const assigned = o.assigned_to ? allMembers.find((m) => m.id === o.assigned_to) : null;
  // A revoked member can still be shown as the current assignee.
  const memberOptions = assigned && !members.some((m) => m.id === assigned.id) ? [...members, assigned] : members;

  return (
    <>
      <Link href="/admin/opportunities" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="size-4" /> Opportunities
      </Link>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{o.name}</h1>
            <StatusBadge status={o.status} />
            {archived && <Pill>Archived</Pill>}
            {o.needs_review && <Pill tone="amber">Needs review</Pill>}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
            <span className="text-lg font-semibold text-slate-900 tabular-nums">{formatMoney(o.value_cents)}</span>
            {stage && (
              <span className="inline-flex items-center gap-1.5">
                <StageDot color={stage.color} /> {stage.name}
              </span>
            )}
            {contact && (
              <Link href={`/admin/contacts/${contact.id}`} className="font-medium text-[#203056] hover:underline">
                {contactDisplayName(contact)}
              </Link>
            )}
            {contact?.phone && tel && (
              <a href={tel} className="inline-flex items-center gap-1 text-[#203056] hover:underline">
                <Phone className="size-3.5" /> {displayPhone(contact.phone)}
              </a>
            )}
            {contact?.email && (
              <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1 text-[#203056] hover:underline">
                <Mail className="size-3.5" /> {contact.email}
              </a>
            )}
          </div>
          {o.status === 'lost' && o.lost_reason && <p className="mt-2 text-sm text-slate-600">Lost reason: {o.lost_reason}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusControls oppId={id} status={o.status as 'open' | 'won' | 'lost'} archived={archived} />
        </div>
      </div>

      {duplicates.length > 0 && !archived && (
        <section className="mb-6 rounded-xl border border-amber-200 bg-amber-50/70 p-4" aria-labelledby="dup-title">
          <h2 id="dup-title" className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <AlertTriangle className="size-4" /> Possible duplicate
          </h2>
          <p className="mt-1 text-sm text-amber-800">
            {contact ? contactDisplayName(contact) : 'This contact'} has {duplicates.length} other open opportunit{duplicates.length === 1 ? 'y' : 'ies'}. If this one was created by mistake, archive it from the ⋯ menu.
          </p>
          <ul className="mt-2 space-y-1">
            {duplicates.map((d) => (
              <li key={d.id} className="text-sm">
                <Link href={`/admin/opportunities/${d.id}`} className="font-medium text-[#203056] hover:underline">
                  {d.name}
                </Link>
                <span className="text-amber-800">
                  {' '}
                  · {formatMoney(d.value_cents)} · {stageById.get(d.stage_id)?.name ?? 'Stage'} · created {formatDate(d.created_at, tz)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Stage">
            <StageSelect oppId={id} stageId={o.stage_id} stages={stages} disabled={archived} />
            <p className="mt-2 text-xs text-slate-500">In this stage since {formatDate(o.stage_changed_at, tz)}. Won and lost are separate from the stage — use the buttons above.</p>
          </Panel>

          <Panel title="Details">
            <OpportunityDetailsForm
              oppId={id}
              disabled={archived}
              members={memberOptions}
              contact={contact ? { id: contact.id, full_name: contact.full_name, email: contact.email, phone: contact.phone } : null}
              initial={{
                name: o.name,
                value: (o.value_cents / 100).toFixed(2).replace(/\.00$/, ''),
                service: o.service ?? '',
                assigned_to: o.assigned_to ?? '',
                source: o.source ?? '',
              }}
            />
            <dl className="mt-4 divide-y divide-slate-100 border-t border-slate-100 pt-2">
              <InfoRow label="Created">{formatDateTime(o.created_at, tz)}</InfoRow>
              {o.closed_at && <InfoRow label={o.status === 'won' ? 'Won on' : 'Closed on'}>{formatDateTime(o.closed_at, tz)}</InfoRow>}
              <InfoRow label="Last activity">{formatRelative(o.last_activity_at, tz)}</InfoRow>
              {o.external_id && <InfoRow label="Imported ID">{o.external_id}</InfoRow>}
            </dl>
          </Panel>

          <Panel title="Automations">
            <EnrollmentsPanel
              enrollments={enrollments}
              automations={automations}
              contactId={o.contact_id}
              opportunityId={id}
              canEnroll={!!contact && !contact.archived_at && !contact.anonymized_at && !!contact.email && !archived}
              cannotEnrollReason={!contact ? 'Link a contact first.' : !contact.email ? 'The contact needs an email address.' : contact.archived_at ? 'The contact is archived.' : archived ? 'Restore this opportunity to enroll.' : undefined}
              tz={tz}
            />
          </Panel>
        </div>

        <div className="space-y-6 lg:col-span-3">
          <Panel title="Notes" description="Internal only — never shown to customers.">
            <NotesPanel notes={notes} opportunityId={id} contactId={o.contact_id} currentMemberId={member.id} tz={tz} />
          </Panel>
          <Panel title="Original website inquiry">
            <SubmissionList rows={submission ? [submission as SubmissionRow] : []} fileUrls={fileUrls} tz={tz} emptyText="This opportunity wasn’t created from a website form." />
          </Panel>
          <Panel title="Email history" bodyClassName="py-1 sm:py-1">
            <EmailHistory rows={emails} tz={tz} />
          </Panel>
          <Panel title="Activity">
            <ActivityTimeline entries={activity} actors={memberMapOf(allMembers)} tz={tz} />
          </Panel>
        </div>
      </div>
    </>
  );
}
