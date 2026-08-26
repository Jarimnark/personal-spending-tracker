const thb = new Intl.NumberFormat("th-TH", {
  style: "currency",
  currency: "THB",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const thbWhole = new Intl.NumberFormat("th-TH", {
  style: "currency",
  currency: "THB",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatTHB(amount: number): string {
  return thb.format(amount);
}

/** Compact THB for axis ticks and tight labels (no satang). */
export function formatTHBWhole(amount: number): string {
  return thbWhole.format(amount);
}

/** Local date -> YYYY-MM-DD (avoids the UTC shift of toISOString). */
export function toDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDateString(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

const dayMonth = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
});

const dayMonthYear = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const weekdayDayMonth = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
});

export function formatDayMonth(s: string): string {
  return dayMonth.format(parseDateString(s));
}

export function formatFullDate(s: string): string {
  return dayMonthYear.format(parseDateString(s));
}

export function formatDayHeading(s: string, todayStr: string): string {
  if (s === todayStr) return "Today";
  const yesterday = new Date(parseDateString(todayStr));
  yesterday.setDate(yesterday.getDate() - 1);
  if (s === toDateString(yesterday)) return "Yesterday";
  return weekdayDayMonth.format(parseDateString(s));
}

export function formatRangeLabel(from: string, to: string): string {
  const f = parseDateString(from);
  const t = parseDateString(to);
  if (f.getFullYear() === t.getFullYear()) {
    return `${dayMonth.format(f)} – ${dayMonthYear.format(t)}`;
  }
  return `${dayMonthYear.format(f)} – ${dayMonthYear.format(t)}`;
}
