import { describe, expect, it } from 'vitest';
import { CSV_BOM, csvFilename, escapeCsvCell, sanitizeCsvValue, toCsv, toCsvRow } from '@/lib/csv';

describe('formula-injection protection', () => {
  it.each(['=SUM(A1:A2)', '+1 662 555 0101', '-2+3', '@cmd', '\tTAB', '\rCR', '=HYPERLINK("http://evil")'])('prefixes %j with a quote', (v) => {
    expect(sanitizeCsvValue(v)).toBe(`'${v}`);
  });
  it.each(['Hello', 'a=b', 'john@example.com', '100', ''])('leaves %j alone', (v) => {
    expect(sanitizeCsvValue(v)).toBe(v);
  });
  it('handles null, numbers, booleans and dates', () => {
    expect(sanitizeCsvValue(null)).toBe('');
    expect(sanitizeCsvValue(undefined)).toBe('');
    expect(sanitizeCsvValue(12.5)).toBe('12.5');
    expect(sanitizeCsvValue(-3)).toBe("'-3");
    expect(sanitizeCsvValue(true)).toBe('true');
    expect(sanitizeCsvValue(new Date('2026-01-02T03:04:05Z'))).toBe('2026-01-02T03:04:05.000Z');
  });
});

describe('CSV writing', () => {
  it('quotes cells with commas, quotes and newlines', () => {
    expect(escapeCsvCell('plain')).toBe('plain');
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"');
  });
  it('sanitises before quoting', () => {
    expect(toCsvRow(['=1+2', 'x,y'])).toBe(`'=1+2,"x,y"\r\n`);
  });
  it('builds a document with header and optional BOM', () => {
    const csv = toCsv([{ header: 'Name', value: (r: { n: string }) => r.n }, { header: 'Formula', value: () => '@SUM(1)' }], [{ n: 'Ann' }], { bom: true });
    expect(csv.startsWith(CSV_BOM)).toBe(true);
    expect(csv).toBe(`${CSV_BOM}Name,Formula\r\nAnn,'@SUM(1)\r\n`);
  });
  it('builds safe file names', () => {
    expect(csvFilename('Form Submissions!', '2026-12-07')).toBe('form-submissions--2026-12-07.csv');
    expect(csvFilename('contacts', 'bad')).toMatch(/^contacts-\d{4}-\d{2}-\d{2}\.csv$/);
  });
});
