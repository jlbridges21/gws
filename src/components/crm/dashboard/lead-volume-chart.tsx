import { format, parseISO } from 'date-fns';

type Point = { bucket: string; count: number };

function niceMax(n: number) {
  if (n <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(n));
  const steps = [1, 2, 2.5, 5, 10];
  for (const s of steps) if (n <= s * pow) return s * pow;
  return 10 * pow;
}

function bucketLabel(b: string, bucket: 'day' | 'week' | 'month', short = true) {
  const d = parseISO(b);
  if (bucket === 'month') return format(d, short ? 'MMM' : 'MMMM yyyy');
  if (bucket === 'week') return short ? format(d, 'MMM d') : `Week of ${format(d, 'MMM d, yyyy')}`;
  return format(d, short ? 'MMM d' : 'EEE, MMM d, yyyy');
}

/** Dependency-free SVG bar chart of website leads per day/week/month. */
export function LeadVolumeChart({ data, bucket }: { data: Point[]; bucket: 'day' | 'week' | 'month' }) {
  const W = 720;
  const H = 200;
  const pad = { l: 32, r: 8, t: 10, b: 26 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const max = niceMax(Math.max(0, ...data.map((d) => d.count)));
  const n = Math.max(1, data.length);
  const slot = innerW / n;
  const barW = Math.max(2, Math.min(36, slot * 0.68));
  const labelEvery = Math.max(1, Math.ceil(n / 8));
  const ticks = [0, max / 2, max];
  const total = data.reduce((s, d) => s + d.count, 0);

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Lead volume: ${total} leads in this period`}>
        {ticks.map((t) => {
          const y = pad.t + innerH - (t / max) * innerH;
          return (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray={t === 0 ? undefined : '3 3'} />
              <text x={pad.l - 6} y={y + 3.5} textAnchor="end" fontSize="10" fill="#94a3b8">
                {Number.isInteger(t) ? t : t.toFixed(1)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = (d.count / max) * innerH;
          const x = pad.l + i * slot + (slot - barW) / 2;
          const y = pad.t + innerH - h;
          return (
            <g key={d.bucket}>
              <rect x={pad.l + i * slot} y={pad.t} width={slot} height={innerH} fill="transparent">
                <title>{`${bucketLabel(d.bucket, bucket, false)}: ${d.count} lead${d.count === 1 ? '' : 's'}`}</title>
              </rect>
              {d.count > 0 && (
                <rect x={x} y={y} width={barW} height={Math.max(h, 1.5)} rx={Math.min(3, barW / 3)} fill="#203056" opacity="0.85" pointerEvents="none" />
              )}
              {i % labelEvery === 0 && (
                <text x={pad.l + i * slot + slot / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#64748b">
                  {bucketLabel(d.bucket, bucket)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="sr-only">
        {data.map((d) => `${bucketLabel(d.bucket, bucket, false)}: ${d.count}`).join('; ')}
      </figcaption>
    </figure>
  );
}
