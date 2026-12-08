import { describe, expect, it } from 'vitest';
import { decodeCsvBytes, parseCsvText } from '@/lib/crm/import/parse';
import { mappingProblems, suggestMapping } from '@/lib/crm/import/mapping';
import { normalizeImportEmail, normalizeImportPhone, parseImportDate, parseImportMoney, parseImportStatus, splitName } from '@/lib/crm/import/normalize';
import { buildContactRow, buildOpportunityRow, distinctValues, suggestMemberMap } from '@/lib/crm/import/build';
import { parseMoneyToCents } from '@/lib/format';
import { positionBetween, renumbered } from '@/lib/crm/positions';
import { resolveRange } from '@/lib/crm/dates';

const TZ = 'America/Chicago';
const NOW = new Date('2026-12-07T18:00:00Z');

describe('decodeCsvBytes', () => {
  it('strips a UTF-8 BOM', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('Name\nJosé')]);
    expect(decodeCsvBytes(bytes)).toEqual({ text: 'Name\nJosé', encoding: 'utf-8' });
  });
  it('decodes UTF-16 LE with BOM', () => {
    const s = 'First Name,Email\r\nAnn,a@x.com';
    const buf = new Uint8Array(2 + s.length * 2);
    buf[0] = 0xff;
    buf[1] = 0xfe;
    for (let i = 0; i < s.length; i++) buf[2 + i * 2] = s.charCodeAt(i);
    expect(decodeCsvBytes(buf)).toEqual({ text: s, encoding: 'utf-16le' });
  });
  it('detects UTF-16 LE without BOM', () => {
    const s = 'Name,Phone\nBob,123';
    const buf = new Uint8Array(s.length * 2);
    for (let i = 0; i < s.length; i++) buf[i * 2] = s.charCodeAt(i);
    expect(decodeCsvBytes(buf).text).toBe(s);
  });
  it('falls back to Windows-1252 for legacy Excel files', () => {
    // "Café" with é = 0xE9 (invalid as UTF-8) and a curly apostrophe 0x92
    const buf = new Uint8Array([0x43, 0x61, 0x66, 0xe9, 0x2c, 0x92]);
    expect(decodeCsvBytes(buf)).toEqual({ text: 'Café,’', encoding: 'windows-1252' });
  });
});

describe('parseCsvText', () => {
  it('parses quoted fields, CRLF and detects the header row', () => {
    const p = parseCsvText('﻿Contact Name,Email,Notes\r\n"Smith, Ann",ann@x.com,"multi\nline"\r\n,,\r\nBob,bob@x.com,\r\n');
    expect(p.headers).toEqual(['Contact Name', 'Email', 'Notes']);
    expect(p.rows).toHaveLength(2);
    expect(p.rows[0]).toEqual({ 'Contact Name': 'Smith, Ann', Email: 'ann@x.com', Notes: 'multi\nline' });
  });
  it('skips a title line above the real header', () => {
    const p = parseCsvText('Exported contacts\nFirst Name,Last Name,Email\nAnn,Lee,a@x.com\n');
    expect(p.headers).toEqual(['First Name', 'Last Name', 'Email']);
    expect(p.headerRow).toBe(2);
    expect(p.rows[0]['Last Name']).toBe('Lee');
  });
  it('names blank and duplicate headers', () => {
    const p = parseCsvText('Email,,Email\na,b,c\n');
    expect(p.headers).toEqual(['Email', 'Column 2', 'Email (2)']);
  });
  it('supports semicolon-delimited files', () => {
    const p = parseCsvText('Name;Email\nAnn;a@x.com\n');
    expect(p.rows[0]).toEqual({ Name: 'Ann', Email: 'a@x.com' });
  });
  it('returns nothing for empty input', () => {
    expect(parseCsvText('').rows).toHaveLength(0);
  });
});

describe('suggestMapping', () => {
  it('maps GoHighLevel contact exports', () => {
    const m = suggestMapping(['Contact Id', 'First Name', 'Last Name', 'Email', 'Phone', 'Source', 'Assigned', 'Date Created', 'Tags', 'Notes', 'Business Name', 'Postal Code'], 'contacts');
    expect(m).toMatchObject({ external_id: 'Contact Id', first_name: 'First Name', last_name: 'Last Name', email: 'Email', phone: 'Phone', source: 'Source', assigned: 'Assigned', created_at: 'Date Created', tags: 'Tags', notes: 'Notes', company: 'Business Name', postal_code: 'Postal Code' });
  });
  it('maps GoHighLevel opportunity exports without confusing contact and opportunity ids', () => {
    const m = suggestMapping(['Id', 'Opportunity Name', 'Contact Name', 'Contact Id', 'Email', 'Phone', 'Lead Value', 'Pipeline Stage', 'Status', 'Assigned', 'Source', 'Created On', 'Lost Reason'], 'opportunities');
    expect(m).toMatchObject({ external_id: 'Id', name: 'Opportunity Name', contact_name: 'Contact Name', contact_external_id: 'Contact Id', contact_email: 'Email', contact_phone: 'Phone', value: 'Lead Value', stage: 'Pipeline Stage', status: 'Status', assigned: 'Assigned', created_at: 'Created On', lost_reason: 'Lost Reason' });
  });
  it('recognises "Monetary Value" and loose header spellings', () => {
    const m = suggestMapping(['monetary_value', 'E-mail', 'Opportunity'], 'opportunities');
    expect(m.value).toBe('monetary_value');
    expect(m.contact_email).toBe('E-mail');
    expect(m.name).toBe('Opportunity');
  });
  it('reports missing essentials', () => {
    expect(mappingProblems({}, 'contacts')).toHaveLength(1);
    expect(mappingProblems({ name: 'x' }, 'opportunities')).toHaveLength(1);
    expect(mappingProblems({ email: 'Email' }, 'contacts')).toHaveLength(0);
  });
});

describe('value parsing', () => {
  it.each([
    ['$1,250.50', 125050],
    ['1250', 125000],
    ['USD 99.9', 9990],
    ['0', 0],
    ['12.345', 1235],
    ['', null],
  ])('parseImportMoney(%j) = %j', (input, cents) => {
    expect(parseImportMoney(input)).toBe(cents);
  });
  it.each(['abc', '-5', '(20)', '1.2.3'])('rejects %j', (v) => {
    expect(Number.isNaN(parseImportMoney(v))).toBe(true);
  });
  it('parseMoneyToCents (form input) is strict', () => {
    expect(parseMoneyToCents('$1,250.5')).toBe(125050);
    expect(parseMoneyToCents('')).toBe(0);
    expect(parseMoneyToCents('12.345')).toBeNull();
    expect(parseMoneyToCents('ten')).toBeNull();
  });
});

describe('date, status, email, phone and name parsing', () => {
  it('reads naive dates in the business timezone', () => {
    expect(parseImportDate('2025-03-04 10:15:00', TZ, NOW)).toBe('2025-03-04T16:15:00.000Z');
    expect(parseImportDate('03/15/2025', TZ, NOW)).toBe('2025-03-15T05:00:00.000Z');
    expect(parseImportDate('3/15/2025 2:30 PM', TZ, NOW)).toBe('2025-03-15T19:30:00.000Z');
    expect(parseImportDate('Jan 5, 2024 10:00 AM', TZ, NOW)).toBe('2024-01-05T16:00:00.000Z');
    expect(parseImportDate('5 Jan 2024', TZ, NOW)).toBe('2024-01-05T06:00:00.000Z');
    expect(parseImportDate('2025-03-04T10:00:00Z', TZ, NOW)).toBe('2025-03-04T10:00:00.000Z');
  });
  it('rejects impossible or future dates', () => {
    expect(parseImportDate('31/31/2025', TZ, NOW)).toBe('invalid');
    expect(parseImportDate('02/30/2025', TZ, NOW)).toBe('invalid');
    expect(parseImportDate('2030-01-01', TZ, NOW)).toBe('invalid');
    expect(parseImportDate('soon', TZ, NOW)).toBe('invalid');
    expect(parseImportDate('', TZ, NOW)).toBeNull();
  });
  it('maps statuses (abandoned → lost)', () => {
    expect(parseImportStatus('Open')).toBe('open');
    expect(parseImportStatus('won')).toBe('won');
    expect(parseImportStatus('LOST')).toBe('lost');
    expect(parseImportStatus('abandoned')).toBe('lost');
    expect(parseImportStatus('')).toBeNull();
    expect(parseImportStatus('maybe')).toBe('invalid');
  });
  it('normalises email and phone', () => {
    expect(normalizeImportEmail(' Ann@Example.COM ')).toEqual({ email: 'Ann@Example.COM', normalized: 'ann@example.com', invalid: false });
    expect(normalizeImportEmail('nope').invalid).toBe(true);
    expect(normalizeImportPhone('(662) 584-6019').normalized).toBe('+16625846019');
    expect(normalizeImportPhone('12').invalid).toBe(true);
  });
  it('splits names', () => {
    expect(splitName('Mary Ann Smith')).toEqual({ first: 'Mary Ann', last: 'Smith' });
    expect(splitName('Cher')).toEqual({ first: 'Cher', last: null });
  });
});

describe('row building', () => {
  const members = [{ id: '00000000-0000-4000-8000-000000000001', email: 'garrett@example.com', full_name: 'Garrett Webb' }];
  it('builds a contact with notes, tags, address and member', () => {
    const memberMap = suggestMemberMap([{ key: 'garrett webb' }, { key: 'nobody' }], members);
    expect(memberMap).toEqual({ 'garrett webb': members[0].id, nobody: null });
    const mapping = suggestMapping(['First Name', 'Last Name', 'Email', 'Phone', 'Address', 'City', 'State', 'Postal Code', 'Assigned', 'Tags', 'Notes', 'Date Created'], 'contacts');
    const b = buildContactRow(
      { 'First Name': 'Ann', 'Last Name': 'Lee', Email: 'ANN@x.com', Phone: '662-555-0101', Address: '1 Main St', City: 'Oxford', State: 'MS', 'Postal Code': '38655', Assigned: 'Garrett Webb', Tags: 'vip', Notes: 'Gate code 12', 'Date Created': '2025-01-02' },
      mapping,
      { tz: TZ, memberMap, now: NOW },
      2,
    );
    expect(b.errors).toEqual([]);
    expect(b.draft).toMatchObject({ full_name: 'Ann Lee', email_normalized: 'ann@x.com', phone_normalized: '+16625550101', address: '1 Main St, Oxford, MS 38655', assigned_to: members[0].id, created_at: '2025-01-02T06:00:00.000Z' });
    expect(b.draft?.note).toContain('Gate code 12');
    expect(b.draft?.note).toContain('Tags: vip');
  });
  it('flags invalid contact rows', () => {
    const b = buildContactRow({ Email: 'bad' }, { email: 'Email' }, { tz: TZ, memberMap: {}, now: NOW }, 3);
    expect(b.draft).toBeNull();
    expect(b.errors[0]).toMatch(/not a valid email/);
  });
  it('builds an opportunity with status, value and closed date', () => {
    const mapping = suggestMapping(['Opportunity Name', 'Contact Name', 'Email', 'Lead Value', 'Pipeline Stage', 'Status', 'Created On', 'Lost Reason'], 'opportunities');
    const b = buildOpportunityRow(
      { 'Opportunity Name': 'Deck', 'Contact Name': 'Ann Lee', Email: 'ann@x.com', 'Lead Value': '$1,200', 'Pipeline Stage': ' Quote  Sent ', Status: 'abandoned', 'Created On': '2025-02-01', 'Lost Reason': 'Price' },
      mapping,
      { tz: TZ, memberMap: {}, now: NOW },
      2,
    );
    expect(b.errors).toEqual([]);
    expect(b.draft).toMatchObject({ name: 'Deck', value_cents: 120000, stage_key: 'quote sent', status: 'lost', lost_reason: 'Price', closed_at: '2025-02-01T06:00:00.000Z' });
    expect(b.draft?.contact.email_normalized).toBe('ann@x.com');
  });
  it('lists distinct column values by frequency', () => {
    expect(distinctValues([{ s: 'New' }, { s: 'new ' }, { s: 'Won' }, { s: '' }], 's')).toEqual([
      { key: 'new', label: 'New', count: 2 },
      { key: 'won', label: 'Won', count: 1 },
    ]);
  });
});

describe('board positions', () => {
  it('places cards between neighbours', () => {
    expect(positionBetween(undefined, undefined)).toBe(1024);
    expect(positionBetween(undefined, 0)).toBe(-1024);
    expect(positionBetween(1024, undefined)).toBe(2048);
    expect(positionBetween(1, 2)).toBe(1.5);
    expect(positionBetween(0, 0)).toBeNull();
  });
  it('renumbers columns', () => {
    expect([...renumbered([{ id: 'a' }, { id: 'b' }]).entries()]).toEqual([
      ['a', 1024],
      ['b', 2048],
    ]);
  });
});

describe('dashboard ranges (business timezone)', () => {
  it('computes today in Chicago time', () => {
    const r = resolveRange('today', TZ, { now: new Date('2026-12-08T03:00:00Z') }); // Dec 7, 9pm in Chicago
    expect(r.fromDate).toBe('2026-12-07');
    expect(r.from.toISOString()).toBe('2026-12-07T06:00:00.000Z');
    expect(r.to.toISOString()).toBe('2026-12-08T06:00:00.000Z');
    expect(r.bucket).toBe('day');
  });
  it('handles presets, custom ranges and DST', () => {
    expect(resolveRange('7d', TZ, { now: NOW }).fromDate).toBe('2026-12-01');
    expect(resolveRange('month', TZ, { now: NOW }).fromDate).toBe('2026-12-01');
    const y = resolveRange('year', TZ, { now: NOW });
    expect(y.fromDate).toBe('2026-01-01');
    expect(y.bucket).toBe('month');
    const c = resolveRange('custom', TZ, { from: '2026-03-10', to: '2026-03-01', now: NOW });
    expect([c.fromDate, c.toDate]).toEqual(['2026-03-01', '2026-03-10']);
    expect(c.from.toISOString()).toBe('2026-03-01T06:00:00.000Z'); // CST
    expect(c.to.toISOString()).toBe('2026-03-11T05:00:00.000Z'); // CDT after DST change
    expect(resolveRange('nonsense', TZ, { now: NOW }).key).toBe('30d');
  });
});
