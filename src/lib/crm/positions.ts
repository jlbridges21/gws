/**
 * Fractional ordering for Kanban cards: a dropped card gets a position between its
 * neighbours. Returns null when there is no room left (neighbours equal or too close),
 * meaning the column should be renumbered first.
 */
export const POSITION_STEP = 1024;

export function positionBetween(prev: number | undefined, next: number | undefined): number | null {
  if (prev === undefined && next === undefined) return POSITION_STEP;
  if (prev === undefined) return (next as number) - POSITION_STEP;
  if (next === undefined) return prev + POSITION_STEP;
  if (!(next > prev) || next - prev < 1e-6) return null;
  return prev + (next - prev) / 2;
}

/** Fresh evenly spaced positions for an ordered column. */
export function renumbered<T extends { id: string }>(items: T[]): Map<string, number> {
  return new Map(items.map((it, i) => [it.id, (i + 1) * POSITION_STEP]));
}
