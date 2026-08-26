"use client";

import { useMemo } from "react";
import type { Transaction } from "@/lib/types";
import { eachDay, type DateRange } from "@/lib/cycle";
import { formatTHB } from "@/lib/format";

export default function StatTiles({
  transactions,
  range,
  todayStr,
}: {
  transactions: Transaction[];
  range: DateRange;
  todayStr: string;
}) {
  const { total, perDay, count } = useMemo(() => {
    const total = transactions.reduce((s, t) => s + t.amount, 0);
    const days = eachDay(range);
    // Average over elapsed days only, so a cycle in progress isn't diluted
    // by days that haven't happened yet.
    const elapsed = days.filter((d) => d <= todayStr).length || days.length;
    return {
      total,
      perDay: total / Math.max(elapsed, 1),
      count: transactions.length,
    };
  }, [transactions, range, todayStr]);

  return (
    <section aria-label="Summary" className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
      <div className="col-span-3 rounded-2xl border border-edge bg-surface px-4 py-4 sm:col-span-1 sm:py-5">
        <div className="text-xs font-medium uppercase tracking-wide text-muted">
          Total spent
        </div>
        <div className="mt-1 text-3xl font-semibold tracking-tight">
          {formatTHB(total)}
        </div>
      </div>
      <div className="rounded-2xl border border-edge bg-surface px-4 py-4 sm:py-5">
        <div className="text-xs font-medium uppercase tracking-wide text-muted">
          Avg / day
        </div>
        <div className="mt-1 text-lg font-semibold tracking-tight sm:text-xl">
          {formatTHB(perDay)}
        </div>
      </div>
      <div className="col-span-2 rounded-2xl border border-edge bg-surface px-4 py-4 sm:col-span-1 sm:py-5">
        <div className="text-xs font-medium uppercase tracking-wide text-muted">
          Transactions
        </div>
        <div className="mt-1 text-lg font-semibold tracking-tight sm:text-xl">
          {count}
        </div>
      </div>
    </section>
  );
}
