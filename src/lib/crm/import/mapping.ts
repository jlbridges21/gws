/**
 * Import field definitions and smart column-mapping suggestions for CSV exports
 * (GoHighLevel and similar tools). Column names are never assumed to be exact.
 */
export type ImportKind = 'contacts' | 'opportunities';

export type ImportField = {
  key: string;
  label: string;
  /** Normalised header names (lowercase, letters/digits only) that match exactly. */
  synonyms: string[];
  help?: string;
};

export const CONTACT_FIELDS: ImportField[] = [
  { key: 'external_id', label: 'Record ID (from old system)', synonyms: ['id', 'contactid', 'externalid', 'recordid', 'ghlid'], help: 'Used to avoid importing the same record twice.' },
  { key: 'first_name', label: 'First name', synonyms: ['firstname', 'first', 'fname', 'givenname'] },
  { key: 'last_name', label: 'Last name', synonyms: ['lastname', 'last', 'lname', 'surname', 'familyname'] },
  { key: 'full_name', label: 'Full name', synonyms: ['name', 'fullname', 'contactname', 'contact', 'customername', 'customer'] },
  { key: 'email', label: 'Email', synonyms: ['email', 'emailaddress', 'email1', 'primaryemail', 'contactemail'] },
  { key: 'phone', label: 'Phone', synonyms: ['phone', 'phonenumber', 'mobile', 'mobilephone', 'cell', 'cellphone', 'primaryphone', 'telephone', 'contactphone'] },
  { key: 'company', label: 'Company', synonyms: ['company', 'companyname', 'business', 'businessname', 'organization', 'organisation'] },
  { key: 'address', label: 'Street address', synonyms: ['address', 'address1', 'streetaddress', 'street', 'fulladdress', 'propertyaddress', 'addressline1'] },
  { key: 'city', label: 'City', synonyms: ['city', 'town'] },
  { key: 'state', label: 'State', synonyms: ['state', 'province', 'region'] },
  { key: 'postal_code', label: 'ZIP / postal code', synonyms: ['postalcode', 'zip', 'zipcode', 'postcode'] },
  { key: 'source', label: 'Lead source', synonyms: ['source', 'leadsource', 'contactsource'] },
  { key: 'assigned', label: 'Assigned team member', synonyms: ['assigned', 'assignedto', 'owner', 'assigneduser', 'user', 'contactowner'] },
  { key: 'created_at', label: 'Date created', synonyms: ['datecreated', 'createdon', 'created', 'createdat', 'dateadded', 'createddate', 'createdtime'] },
  { key: 'tags', label: 'Tags (saved as a note)', synonyms: ['tags', 'tag', 'labels'] },
  { key: 'notes', label: 'Notes', synonyms: ['notes', 'note', 'description', 'comments', 'comment'] },
];

export const OPPORTUNITY_FIELDS: ImportField[] = [
  { key: 'external_id', label: 'Opportunity ID (from old system)', synonyms: ['id', 'opportunityid', 'externalid', 'dealid', 'recordid'], help: 'Used to avoid importing the same opportunity twice.' },
  { key: 'name', label: 'Opportunity name', synonyms: ['opportunityname', 'opportunity', 'dealname', 'title', 'name'] },
  { key: 'contact_external_id', label: 'Contact ID (from old system)', synonyms: ['contactid', 'contactexternalid'] },
  { key: 'contact_name', label: 'Contact name', synonyms: ['contactname', 'contact', 'fullname', 'customername', 'customer'] },
  { key: 'contact_email', label: 'Contact email', synonyms: ['email', 'contactemail', 'emailaddress'] },
  { key: 'contact_phone', label: 'Contact phone', synonyms: ['phone', 'contactphone', 'phonenumber', 'mobile'] },
  { key: 'value', label: 'Value', synonyms: ['leadvalue', 'monetaryvalue', 'value', 'amount', 'opportunityvalue', 'dealvalue'] },
  { key: 'stage', label: 'Pipeline stage', synonyms: ['pipelinestage', 'stage', 'stagename', 'pipelinestagename'] },
  { key: 'status', label: 'Status (open / won / lost)', synonyms: ['status', 'opportunitystatus', 'dealstatus'] },
  { key: 'assigned', label: 'Assigned team member', synonyms: ['assigned', 'assignedto', 'owner', 'assigneduser', 'user', 'opportunityowner'] },
  { key: 'source', label: 'Lead source', synonyms: ['source', 'leadsource', 'opportunitysource'] },
  { key: 'service', label: 'Service', synonyms: ['service', 'services', 'servicetype', 'product', 'requestedservice'] },
  { key: 'created_at', label: 'Date created', synonyms: ['datecreated', 'createdon', 'created', 'createdat', 'dateadded', 'createddate'] },
  { key: 'closed_at', label: 'Date closed', synonyms: ['closedon', 'closeddate', 'dateclosed', 'closedat', 'laststatuschangedate', 'laststatuschangeat', 'wondate'] },
  { key: 'lost_reason', label: 'Lost reason', synonyms: ['lostreason', 'lostreasonname', 'reasonlost'] },
  { key: 'tags', label: 'Tags (saved as a note)', synonyms: ['tags', 'tag', 'labels'] },
  { key: 'notes', label: 'Notes', synonyms: ['notes', 'note', 'description', 'comments', 'comment'] },
];

export const fieldsFor = (kind: ImportKind) => (kind === 'contacts' ? CONTACT_FIELDS : OPPORTUNITY_FIELDS);

/** field key -> CSV header (or null when not imported) */
export type ColumnMapping = Record<string, string | null>;

export const normalizeHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Suggest a mapping: exact synonym matches first (earlier synonyms win), then headers
 * that contain a synonym. Each header and each field is used at most once.
 */
export function suggestMapping(headers: string[], kind: ImportKind): ColumnMapping {
  const fields = fieldsFor(kind);
  const candidates: { field: string; header: string; score: number }[] = [];
  for (const header of headers) {
    const n = normalizeHeader(header);
    if (!n) continue;
    for (const f of fields) {
      const exact = f.synonyms.indexOf(n);
      if (exact >= 0) {
        candidates.push({ field: f.key, header, score: 1000 - exact });
        continue;
      }
      const partial = f.synonyms.findIndex((s) => s.length >= 4 && (n.includes(s) || (n.length >= 5 && s.includes(n))));
      if (partial >= 0) candidates.push({ field: f.key, header, score: 500 - partial - Math.abs(n.length - f.synonyms[partial].length) });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const mapping: ColumnMapping = Object.fromEntries(fields.map((f) => [f.key, null]));
  const usedHeaders = new Set<string>();
  for (const c of candidates) {
    if (mapping[c.field] || usedHeaders.has(c.header)) continue;
    mapping[c.field] = c.header;
    usedHeaders.add(c.header);
  }
  return mapping;
}

/** Minimum fields a mapping needs before importing. Returns problems in plain language. */
export function mappingProblems(mapping: ColumnMapping, kind: ImportKind): string[] {
  const problems: string[] = [];
  if (kind === 'contacts') {
    if (!mapping.full_name && !mapping.first_name && !mapping.last_name && !mapping.email && !mapping.phone) {
      problems.push('Choose at least one column for name, email or phone.');
    }
  } else {
    if (!mapping.name && !mapping.contact_name) problems.push('Choose a column for the opportunity name or contact name.');
    if (!mapping.contact_external_id && !mapping.contact_email && !mapping.contact_phone && !mapping.contact_name) {
      problems.push('Choose at least one contact column (contact ID, email, phone or name) so each opportunity can be linked to a contact.');
    }
  }
  return problems;
}
