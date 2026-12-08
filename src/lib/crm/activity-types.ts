/** Activity log type groups used for filtering (types are dotted: "contact.created"). */
export const ACTIVITY_GROUPS = [
  { key: 'leads', label: 'Leads', prefixes: ['form.'] },
  { key: 'contacts', label: 'Contacts', prefixes: ['contact.', 'note.'] },
  { key: 'opportunities', label: 'Opportunities', prefixes: ['opportunity.', 'pipeline.'] },
  { key: 'website', label: 'Website', prefixes: ['website.', 'media.', 'redirect.', 'site.'] },
  { key: 'email', label: 'Email', prefixes: ['email.', 'template.'] },
  { key: 'automations', label: 'Automations', prefixes: ['automation.'] },
  { key: 'team', label: 'Team', prefixes: ['team.', 'settings.', 'account.'] },
  { key: 'imports', label: 'Imports & exports', prefixes: ['import.', 'export.'] },
] as const;

export type ActivityGroupKey = (typeof ACTIVITY_GROUPS)[number]['key'];

export function activityGroupOf(type: string) {
  return ACTIVITY_GROUPS.find((g) => g.prefixes.some((p) => type.startsWith(p)));
}

/** Link to the entity an activity entry is about, when the platform has a page for it. */
export function activityEntityHref(a: { entity_type: string | null; entity_id: string | null; contact_id: string | null; opportunity_id: string | null }): string | null {
  if (a.opportunity_id) return `/admin/opportunities/${a.opportunity_id}`;
  if (a.contact_id) return `/admin/contacts/${a.contact_id}`;
  switch (a.entity_type) {
    case 'automation':
      return a.entity_id ? `/admin/automations/${a.entity_id}` : '/admin/automations';
    case 'website_version':
      return '/admin/sites';
    case 'team_member':
      return '/admin/settings/team';
    case 'import_batch':
      return '/admin/settings/data';
    case 'pipeline_stage':
      return '/admin/opportunities';
    default:
      return null;
  }
}
