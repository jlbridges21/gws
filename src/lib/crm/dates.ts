import { addDays, differenceInCalendarDays, parseISO } from 'date-fns';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

export const RANGE_OPTIONS = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'month', label: 'This month' },
  { key: 'year', label: 'This year' },
  { key: 'custom', label: 'Custom range' },
] as const;

export type RangeKey = (typeof RANGE_OPTIONS)[number]['key'];
export type Bucket = 'day' | 'week' | 'month';

export type ResolvedRange = {
  key: RangeKey;
  /** inclusive UTC start */
  from: Date;
  /** exclusive UTC end */
  to: Date;
  /** calendar dates (yyyy-MM-dd) in the business timezone, inclusive */
  fromDate: string;
  toDate: string;
  bucket: Bucket;
  label: string;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Calendar-date arithmetic without timezone drift (anchored at UTC noon). */
export function shiftDate(date: string, days: number): string {
  return addDays(parseISO(`${date}T12:00:00Z`), days).toISOString().slice(0, 10);
}

/** Midnight at the start of a business-timezone calendar date, as a UTC instant. */
export function startOfZonedDate(date: string, tz: string): Date {
  return fromZonedTime(`${date}T00:00:00`, tz);
}

export function isRangeKey(v: unknown): v is RangeKey {
  return RANGE_OPTIONS.some((o) => o.key === v);
}

export function bucketFor(fromDate: string, toDate: string): Bucket {
  const days = differenceInCalendarDays(parseISO(toDate), parseISO(fromDate)) + 1;
  if (days <= 31) return 'day';
  if (days <= 190) return 'week';
  return 'month';
}

/**
 * Resolve a dashboard filter into UTC bounds computed in the business timezone.
 * Ranges end at the end of "today" (business time) so partial days are included.
 */
export function resolveRange(key: string | undefined, tz: string, opts: { from?: string; to?: string; now?: Date } = {}): ResolvedRange {
  const now = opts.now ?? new Date();
  const today = formatInTimeZone(now, tz, 'yyyy-MM-dd');
  const k: RangeKey = isRangeKey(key) ? key : '30d';
  let fromDate = today;
  let toDate = today;
  let label: string = RANGE_OPTIONS.find((o) => o.key === k)!.label;
  switch (k) {
    case 'today':
      break;
    case '7d':
      fromDate = shiftDate(today, -6);
      break;
    case '30d':
      fromDate = shiftDate(today, -29);
      break;
    case 'month':
      fromDate = `${today.slice(0, 7)}-01`;
      break;
    case 'year':
      fromDate = `${today.slice(0, 4)}-01-01`;
      break;
    case 'custom': {
      const f = opts.from && DATE_RE.test(opts.from) ? opts.from : shiftDate(today, -29);
      const t = opts.to && DATE_RE.test(opts.to) ? opts.to : today;
      [fromDate, toDate] = f <= t ? [f, t] : [t, f];
      label = `${formatInTimeZone(startOfZonedDate(fromDate, tz), tz, 'MMM d, yyyy')} – ${formatInTimeZone(startOfZonedDate(toDate, tz), tz, 'MMM d, yyyy')}`;
      break;
    }
  }
  return {
    key: k,
    from: startOfZonedDate(fromDate, tz),
    to: startOfZonedDate(shiftDate(toDate, 1), tz),
    fromDate,
    toDate,
    bucket: bucketFor(fromDate, toDate),
    label,
  };
}
