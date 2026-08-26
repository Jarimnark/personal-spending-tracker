"use client";

import { useMemo } from "react";
import type { CategoryColorKey, Transaction } from "@/lib/types";
import { formatTHB } from "@/lib/format";
import CategoryDot from "./CategoryDot";

interface Row {
  id: number;
  name: string;
  color: CategoryColorKey;
  total: number;
  count: number;
}

export default function CategoryBreakdown({
  transactions,
}: {
  transactions: Transaction[];
}) {
  const rows = useMemo<Row[]>(() => {
    const byId = new Map<number, Row>();
    for (const t of transactions) {
      const row = byId.get(t.categoryId) ?? {
        id: t.categoryId,
        name: t.categoryName,
        color: t.categoryColor,
        total: 0,
        count: 0,
      };
      row.total += t.amount;
      row.count += 1;
      byId.set(t.categoryId, row);
    }
    return [...byId.values()].sort((a, b) => b.total - a.total);
  }, [transactions]);

  if (rows.length === 0) return null;

  const grand = rows.reduce((s, r) => s + r.total, 0);
  const maxTotal = rows[0].total;

  return (
    <section
      aria-label="Spending by category"
      className="mb-4 rounded-2xl border border-edge bg-surface p-4"
    >
      <h2 className="mb-3 text-sm font-semibold">By category</h2>
      <ul className="space-y-2.5">
        {rows.map((r) => {
          const pct = grand > 0 ? (r.total / grand) * 100 : 0;
          const barPct = maxTotal > 0 ? (r.total / maxTotal) * 100 : 0;
          return (
            <li key={r.id}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2 font-medium">
                  <CategoryDot color={r.color} />
                  <span className="truncate">{r.name}</span>
                  <span className="text-xs font-normal text-muted">
                    {pct.toFixed(0)}%
                  </span>
                </span>
                <span className="shrink-0 tabular-nums text-ink-2">
                  {formatTHB(r.total)}
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full"
                style={{ background: "var(--grid)" }}
                role="presentation"
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${Math.max(barPct, 1.5)}%`,
                    background: `var(--cat-${r.color})`,
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
