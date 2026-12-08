/**
 * CSV writing helpers shared by every export.
 *
 * Formula-injection protection: spreadsheet apps execute cells that begin with
 * = + - @ (and tab / carriage return), so such cells are prefixed with a single
 * quote. This is the OWASP-recommended mitigation for CSV exports.
 */
const DANGEROUS_PREFIX = /^[=+\-@\t\r]/;

/** UTF-8 byte-order mark so Excel opens exports with the right encoding. */
export const CSV_BOM = '﻿';

export type CsvValue = string | number | boolean | null | undefined | Date;

/** Neutralise spreadsheet formulas. */
export function sanitizeCsvValue(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  const s = value instanceof Date ? value.toISOString() : String(value);
  return DANGEROUS_PREFIX.test(s) ? `'${s}` : s;
}

/** Quote a single (already sanitised) cell per RFC 4180. */
export function escapeCsvCell(s: string): string {
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsvRow(values: CsvValue[]): string {
  return values.map((v) => escapeCsvCell(sanitizeCsvValue(v))).join(',') + '\r\n';
}

export type CsvColumn<T> = { header: string; value: (row: T) => CsvValue };

/** Build a full CSV document (header + rows). */
export function toCsv<T>(columns: CsvColumn<T>[], rows: T[], { bom = false }: { bom?: boolean } = {}): string {
  let out = bom ? CSV_BOM : '';
  out += toCsvRow(columns.map((c) => c.header));
  for (const r of rows) out += toCsvRow(columns.map((c) => c.value(r)));
  return out;
}

/** Safe file name for Content-Disposition, e.g. contacts-2026-12-07.csv */
export function csvFilename(base: string, day: string = new Date().toISOString().slice(0, 10)): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : new Date().toISOString().slice(0, 10);
  return `${base.replace(/[^a-z0-9-]+/gi, '-').toLowerCase()}-${d}.csv`;
}
