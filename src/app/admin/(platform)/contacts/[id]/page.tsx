import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, Mail, MessageSquare, Phone } from 'lucide-react';
import { z } from 'zod';
import { ActivityTimeline } from '@/components/admin/activity-timeline';
import { Button } from '@/components/ui/button';
import { InfoRow, MemberAvatar, Panel, Pill, StageDot, StatusBadge } from '@/components/crm/bits';
import { AddOpportunityForContact, ContactActions } from '@/components/crm/contact-actions';
import { EmailHistory } from '@/components/crm/email-history';
import { EnrollmentsPanel } from '@/components/crm/enrollments-panel';
import { NotesPanel } from '@/components/crm/notes-panel';
import { ReviewPanel, type ConflictContact } from '@/components/crm/review-panel';
import { SubmissionList, type SubmissionRow } from '@/components/crm/submission-list';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getActiveMembers, getAllMembers, getBusinessTimezone, getStages } from '@/lib/crm/queries';
import { loadActivity, loadAutomationOptions, loadEmailHistory, loadEnrollments, loadNotes, signSubmissionFiles } from '@/lib/crm/detail';
import { memberMapOf } from '@/lib/crm/labels';
import { contactDisplayName, memberName } from '@/lib/crm/types';
import { formatDate, formatDateTime, formatMoney, formatRelative } from '@/lib/format';
import { displayPhone, telHref } from '@/lib/phone';

export const metadata: Metadata = { title: 'Contact' };

export default async function ContactDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await requireMember();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data: contact } = await supabase.from('contacts').select('*').eq('id', id).maybeSingle();
  if (!contact) notFound();

  const [tz, members, allMembers, stages, oppsRes, subsRes, automations] = await Promise.all([
    getBusinessTimezone(),
    getActiveMembers(),
    getAllMembers(),
    getStages(),
    supabase
      .from('opportunities')
      .select('id, name, value_cents, status, stage_id, service, assigned_to, created_at, archived_at, lost_reason')
      .eq('contact_id', id)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('form_submissions')
      .select('id, form_key, data, form_snapshot, source_page, referrer, utm, match_status, conflict_contact_ids, is_test, created_at, opportunity_id')
      .eq('contact_id', id)
      .order('created_at', { ascending: false })
      .limit(25),
    loadAutomationOptions(supabase),
  ]);
  const opps = oppsRes.data ?? [];
  const oppNames = Object.fromEntries(opps.map((o) => [o.id, o.name]));
  const submissions = subsRes.data ?? [];

  const [notes, emails, enrollments, activity, fileUrls] = await Promise.all([
    loadNotes(supabase, { contactId: id }, allMembers, oppNames),
    loadEmailHistory(supabase, { contactId: id }),
    loadEnrollments(supabase, { contactId: id }, oppNames),
    loadActivity(supabase, { contactId: id }),
    signSubmissionFiles(submissions.map((s) => s.data)),
  ]);

  // Conflicting contacts for the "Needs review" resolution panel.
  let conflicts: ConflictContact[] = [];
  if (contact.needs_review) {
    const ids = [...new Set(submissions.flatMap((s) => s.conflict_contact_ids ?? []))].filter((x) => x !== id);
    const ors = [contact.email_normalized ? `email_normalized.eq.${contact.email_normalized.replace(/[,()"]/g, '')}` : null, contact.phone_normalized ? `phone_normalized.eq.${contact.phone_normalized}` : null].filter(Boolean);
    const [byIds, byIdent] = await Promise.all([
      ids.length ? supabase.from('contacts').select('id, full_name, email, phone, email_normalized, phone_normalized, created_at, archived_at, anonymized_at').in('id', ids) : Promise.resolve({ data: [] }),
      ors.length
        ? supabase.from('contacts').select('id, full_name, email, phone, email_normalized, phone_normalized, created_at, archived_at, anonymized_at').or(ors.join(',')).neq('id', id).is('archived_at', null).limit(10)
        : Promise.resolve({ data: [] }),
    ]);
    const seen = new Set<string>();
    conflicts = [...(byIds.data ?? []), ...(byIdent.data ?? [])]
      .filter((c) => !c.anonymized_at && !seen.has(c.id) && seen.add(c.id))
      .map((c) => ({
        id: c.id,
        full_name: c.full_name,
        email: c.email,
        phone: c.phone,
        created_at: c.created_at,
        archived_at: c.archived_at,
        matchedOn: [
          contact.email_normalized && c.email_normalized === contact.email_normalized ? 'email' : null,
          contact.phone_normalized && c.phone_normalized === contact.phone_normalized ? 'phone' : null,
        ].filter((x): x is string => !!x),
      }));
  }

  const byMember = new Map(allMembers.map((m) => [m.id, m]));
  const assigned = contact.assigned_to ? byMember.get(contact.assigned_to) : null;
  const stageById = new Map(stages.map((s) => [s.id, s]));
  const name = contactDisplayName(contact);
  const anonymized = !!contact.anonymized_at;
  const tel = telHref(contact.phone);

  return (
    <>
      <Link href="/admin/contacts" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="size-4" /> Contacts
      </Link>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <MemberAvatar name={name} size="md" className="size-12 text-sm" />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight text-slate-900">{name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              {contact.phone && tel && (
                <a href={tel} className="inline-flex items-center gap-1 text-[#203056] hover:underline">
                  <Phone className="size-3.5" /> {displayPhone(contact.phone)}
                </a>
              )}
              {contact.email && (
                <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1 text-[#203056] hover:underline">
                  <Mail className="size-3.5" /> {contact.email}
                </a>
              )}
              {contact.needs_review && <Pill tone="amber">Needs review</Pill>}
              {anonymized ? <Pill>Personal data deleted</Pill> : contact.archived_at && <Pill>Archived</Pill>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {contact.phone && tel && (
            <>
              <Button variant="outline" render={<a href={tel} />} nativeButton={false}>
                <Phone /> Call
              </Button>
              <Button variant="outline" render={<a href={tel.replace('tel:', 'sms:')} />} nativeButton={false}>
                <MessageSquare /> Text
              </Button>
            </>
          )}
          <ContactActions
            contactId={id}
            name={name}
            archived={!!contact.archived_at}
            anonymized={anonymized}
            members={members}
            initial={{
              first_name: contact.first_name ?? (contact.last_name ? '' : (contact.full_name ?? '')),
              last_name: contact.last_name ?? '',
              company: contact.company ?? '',
              email: contact.email ?? '',
              phone: contact.phone ?? '',
              address: contact.address ?? '',
              source: contact.source ?? '',
              assigned_to: contact.assigned_to ?? '',
            }}
          />
        </div>
      </div>

      {anonymized && (
        <p className="mb-6 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          This contact’s personal data was deleted on {formatDate(contact.anonymized_at, tz)}. Opportunity values are kept for reporting. Copies of emails already sent and the activity history are retained for legal and audit reasons.
        </p>
      )}

      {contact.needs_review && !anonymized && (
        <div className="mb-6">
          <ReviewPanel contactId={id} contactName={name} reason={contact.review_reason} conflicts={conflicts} tz={tz} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <Panel title="Details">
            <dl className="-my-2 divide-y divide-slate-100">
              <InfoRow label="Email">{contact.email && <a href={`mailto:${contact.email}`} className="text-[#203056] hover:underline">{contact.email}</a>}</InfoRow>
              <InfoRow label="Phone">{contact.phone && (tel ? <a href={tel} className="text-[#203056] hover:underline">{displayPhone(contact.phone)}</a> : contact.phone)}</InfoRow>
              <InfoRow label="Address">{contact.address}</InfoRow>
              <InfoRow label="Company">{contact.company}</InfoRow>
              <InfoRow label="Lead source">{contact.source}</InfoRow>
              <InfoRow label="Assigned to">
                <span className="inline-flex items-center gap-1.5">
                  <MemberAvatar name={assigned ? memberName(assigned) : null} avatarUrl={assigned?.avatar_url} size="xs" />
                  {assigned ? memberName(assigned) : 'Unassigned'}
                </span>
              </InfoRow>
              <InfoRow label="Created">{formatDateTime(contact.created_at, tz)}</InfoRow>
              <InfoRow label="Last activity">{formatRelative(contact.last_activity_at, tz)}</InfoRow>
              {contact.external_id && <InfoRow label="Imported ID">{contact.external_id}</InfoRow>}
            </dl>
          </Panel>

          <Panel
            title="Opportunities"
            actions={<AddOpportunityForContact contact={{ id, full_name: contact.full_name, email: contact.email, phone: contact.phone }} stages={stages} members={members} disabled={anonymized} />}
            bodyClassName="p-0 sm:p-0"
          >
            {opps.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-slate-500">No opportunities yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {opps.map((o) => {
                  const st = stageById.get(o.stage_id);
                  return (
                    <li key={o.id}>
                      <Link href={`/admin/opportunities/${o.id}`} className="block px-4 py-3 hover:bg-slate-50 sm:px-5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="min-w-0 truncate text-sm font-medium text-slate-900">{o.name}</span>
                          <span className="shrink-0 text-sm text-slate-700 tabular-nums">{formatMoney(o.value_cents)}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          {st && (
                            <span className="inline-flex items-center gap-1">
                              <StageDot color={st.color} className="size-2" /> {st.name}
                            </span>
                          )}
                          <StatusBadge status={o.status} />
                          {o.archived_at && <Pill>Archived</Pill>}
                          <span>{formatDate(o.created_at, tz)}</span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel title="Automations">
            <EnrollmentsPanel
              enrollments={enrollments}
              automations={automations}
              contactId={id}
              canEnroll={!anonymized && !contact.archived_at && !!contact.email}
              cannotEnrollReason={anonymized ? 'Personal data was deleted.' : contact.archived_at ? 'Restore the contact to enroll them.' : !contact.email ? 'Add an email address to enroll this contact.' : undefined}
              tz={tz}
            />
          </Panel>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Panel title="Notes" description="Internal only — never shown to customers.">
            {anonymized ? (
              <p className="py-2 text-sm text-slate-500">Notes can’t be added after personal data is deleted.</p>
            ) : (
              <NotesPanel notes={notes} contactId={id} currentMemberId={member.id} tz={tz} />
            )}
          </Panel>

          <Panel id="submissions" title="Form submissions" description="Exactly what was submitted on the website, with the labels shown at the time.">
            <SubmissionList rows={submissions as SubmissionRow[]} fileUrls={fileUrls} tz={tz} />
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
