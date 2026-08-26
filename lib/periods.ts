import {
  cycleRange,
  monthRange,
  trailingRange,
  type DateRange,
} from "./cycle";

/** Timezone used to resolve "today" for server-side date defaults. */
export const APP_TIMEZONE = process.env.APP_TIMEZONE ?? "Asia/Bangkok";

/** Today's date (YYYY-MM-DD) in the app timezone. */
export function todayString(): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Today as a Date at local midnight, from the app-timezone calendar date. */
export function todayDate(): Date {
  const [y, m, d] = todayString().split("-").map(Number);
  return new Date(y, m - 1, d);
}

export const PERIODS = [
  "current_cycle",
  "last_cycle",
  "this_month",
  "last_month",
  "last_7_days",
  "last_30_days",
] as const;

export type Period = (typeof PERIODS)[number];

export function periodRange(period: Period): DateRange {
  const today = todayDate();
  switch (period) {
    case "current_cycle":
      return cycleRange(today, 0);
    case "last_cycle":
      return cycleRange(today, -1);
    case "this_month":
      return monthRange(today, 0);
    case "last_month":
      return monthRange(today, -1);
    case "last_7_days":
      return trailingRange(today, 7);
    case "last_30_days":
      return trailingRange(today, 30);
  }
}
