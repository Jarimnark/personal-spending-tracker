import { toDateString } from "./format";

/** Day of month a spending cycle starts on: 25th -> 24th of next month. */
export const CYCLE_START_DAY = 25;

export interface DateRange {
  from: string; // YYYY-MM-DD inclusive
  to: string; // YYYY-MM-DD inclusive
}

/**
 * The cycle containing `today`, shifted by `offset` cycles.
 * offset 0 = current cycle, -1 = previous, +1 = next.
 */
export function cycleRange(today: Date, offset = 0): DateRange {
  const y = today.getFullYear();
  const m = today.getMonth();
  const startMonth = today.getDate() >= CYCLE_START_DAY ? m : m - 1;
  const start = new Date(y, startMonth + offset, CYCLE_START_DAY);
  const end = new Date(
    start.getFullYear(),
    start.getMonth() + 1,
    CYCLE_START_DAY - 1,
  );
  return { from: toDateString(start), to: toDateString(end) };
}

/** Calendar month containing `today`, shifted by `offset` months. */
export function monthRange(today: Date, offset = 0): DateRange {
  const start = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
  return { from: toDateString(start), to: toDateString(end) };
}

/** Trailing window of `days` days ending today, shifted by whole windows. */
export function trailingRange(today: Date, days: number, offset = 0): DateRange {
  const end = new Date(today);
  end.setDate(end.getDate() + offset * days);
  const start = new Date(end);
  start.setDate(start.getDate() - (days - 1));
  return { from: toDateString(start), to: toDateString(end) };
}

/** Every date in the range, inclusive, as YYYY-MM-DD strings. */
export function eachDay(range: DateRange): string[] {
  const out: string[] = [];
  const [fy, fm, fd] = range.from.split("-").map(Number);
  const [ty, tm, td] = range.to.split("-").map(Number);
  const cur = new Date(fy, fm - 1, fd);
  const end = new Date(ty, tm - 1, td);
  while (cur <= end && out.length < 400) {
    out.push(toDateString(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}
