"use client";

import { useMemo, useState } from "react";
import type { Transaction } from "@/lib/types";
import { formatDayHeading, formatTHB } from "@/lib/format";
import CategoryDot from "./CategoryDot";

export default function TransactionList({
  transactions,
  todayStr,
  onDeleted,
}: {
  transactions: Transaction[];
  todayStr: string;
  onDeleted: () => Promise<void> | void;
}) {
  const [armed, setArmed] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const groups = useMemo(() => {
    const byDate = new Map<string, Transaction[]>();
    for (const t of transactions) {
      const list = byDate.get(t.date) ?? [];
      list.push(t);
      byDate.set(t.date, list);
    }
    return [...byDate.entries()]; // API returns newest first
  }, [transactions]);

  async function remove(id: number) {
    setDeleting(id);
    setError(null);
    try {
      const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Could not delete.");
      }
      await onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    } finally {
      setDeleting(null);
      setArmed(null);
    }
  }

  if (transactions.length === 0) {
    return (
      <section className="rounded-2xl border border-edge bg-surface px-4 py-10 text-center text-sm text-muted">
        No expenses in this period yet. Add one above ↑
      </section>
    );
  }

  return (
    <section aria-label="Transactions" className="rounded-2xl border border-edge bg-surface">
      <h2 className="border-b border-edge px-4 py-3 text-sm font-semibold">
        Transactions
      </h2>

      {error && (
        <p role="alert" className="px-4 pt-3 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="divide-y divide-[var(--grid)]">
        {groups.map(([date, list]) => {
          const dayTotal = list.reduce((s, t) => s + t.amount, 0);
          return (
            <div key={date} className="px-4 py-2.5">
              <div className="mb-1 flex items-baseline justify-between text-xs text-muted">
                <span className="font-medium">
                  {formatDayHeading(date, todayStr)}
                </span>
                <span className="tabular-nums">{formatTHB(dayTotal)}</span>
              </div>
              <ul>
                {list.map((t) => (
                  <li
                    key={t.id}
                    className="group -mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-ghost"
                  >
                    <CategoryDot color={t.categoryColor} />
                    <div className="min-w-0 grow">
                      <span className="text-sm font-medium">
                        {t.categoryName}
                      </span>
                      {t.description && (
                        <span className="ml-2 truncate text-sm text-ink-2">
                          {t.description}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {formatTHB(t.amount)}
                    </span>
                    {armed === t.id ? (
                      <span className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => remove(t.id)}
                          disabled={deleting === t.id}
                          className="rounded-md bg-danger-soft px-2 py-1 text-xs font-semibold text-danger disabled:opacity-50"
                        >
                          {deleting === t.id ? "…" : "Delete"}
                        </button>
                        <button
                          onClick={() => setArmed(null)}
                          className="rounded-md px-2 py-1 text-xs font-medium text-ink-2 hover:bg-ghost"
                        >
                          Keep
                        </button>
                      </span>
                    ) : (
                      <button
                        onClick={() => setArmed(t.id)}
                        aria-label={`Delete ${t.categoryName} expense of ${formatTHB(t.amount)}`}
                        className="shrink-0 rounded-md px-1.5 py-0.5 text-sm text-muted opacity-0 transition-opacity hover:text-danger focus:opacity-100 group-hover:opacity-100"
                      >
                        ✕
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
