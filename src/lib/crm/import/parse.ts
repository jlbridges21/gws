import Papa from 'papaparse';

/**
 * Decode raw CSV bytes. Handles UTF-8 (with/without BOM), UTF-16 LE/BE (with BOM or
 * detected from zero bytes) and falls back to Windows-1252 for legacy Excel exports.
 */
export function decodeCsvBytes(input: ArrayBuffer | Uint8Array): { text: string; encoding: string } {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return { text: new TextDecoder('utf-8').decode(bytes.subarray(3)), encoding: 'utf-8' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { text: new TextDecoder('utf-16le').decode(bytes.subarray(2)), encoding: 'utf-16le' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return { text: new TextDecoder('utf-16be').decode(bytes.subarray(2)), encoding: 'utf-16be' };
  }
  // UTF-16 without BOM: ASCII text has a zero byte in every other position.
  const sample = bytes.subarray(0, Math.min(bytes.length, 400));
  let evenZeros = 0;
  let oddZeros = 0;
  for (let i = 0; i < sample.length; i++) {
    if (sample[i] === 0) {
      if (i % 2 === 0) evenZeros++;
      else oddZeros++;
    }
  }
  const half = sample.length / 2;
  if (sample.length >= 4 && oddZeros > half * 0.4 && evenZeros < half * 0.1) {
    return { text: new TextDecoder('utf-16le').decode(bytes), encoding: 'utf-16le' };
  }
  if (sample.length >= 4 && evenZeros > half * 0.4 && oddZeros < half * 0.1) {
    return { text: new TextDecoder('utf-16be').decode(bytes), encoding: 'utf-16be' };
  }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'utf-8' };
  } catch {
    return { text: new TextDecoder('windows-1252').decode(bytes), encoding: 'windows-1252' };
  }
}

export type ParsedCsv = {
  headers: string[];
  /** Data rows keyed by header. */
  rows: Record<string, string>[];
  /** 1-based line of the header row in the file (for error reports). */
  headerRow: number;
};

const looksNumeric = (s: string) => /^[\s$€£\-+(]*[\d.,]+\)?\s*$/.test(s);

/**
 * Parse CSV text and detect the header row: the first of the opening rows that has
 * mostly-filled, non-numeric cells (skips title lines some exports add).
 */
export function parseCsvText(text: string): ParsedCsv {
  const clean = text.replace(/^﻿/, '');
  const result = Papa.parse<string[]>(clean, { skipEmptyLines: 'greedy', delimiter: '' });
  const data = (result.data ?? []).filter((r) => Array.isArray(r) && r.some((c) => String(c ?? '').trim() !== ''));
  if (data.length === 0) return { headers: [], rows: [], headerRow: 1 };

  const maxCols = Math.max(...data.slice(0, 20).map((r) => r.length));
  let headerIdx = 0;
  for (let i = 0; i < Math.min(data.length, 10); i++) {
    const cells = data[i].map((c) => String(c ?? '').trim());
    const filled = cells.filter(Boolean);
    if (filled.length >= Math.max(1, Math.ceil(maxCols * 0.5)) && !filled.some(looksNumeric)) {
      headerIdx = i;
      break;
    }
  }

  const rawHeaders = data[headerIdx].map((c) => String(c ?? '').trim());
  while (rawHeaders.length < maxCols) rawHeaders.push('');
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h, i) => {
    let name = h || `Column ${i + 1}`;
    const n = seen.get(name.toLowerCase()) ?? 0;
    seen.set(name.toLowerCase(), n + 1);
    if (n > 0) name = `${name} (${n + 1})`;
    return name;
  });

  const rows = data.slice(headerIdx + 1).map((r) => {
    const rec: Record<string, string> = {};
    headers.forEach((h, i) => {
      rec[h] = String(r[i] ?? '').trim();
    });
    return rec;
  });
  return { headers, rows, headerRow: headerIdx + 1 };
}
