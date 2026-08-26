"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Category, Transaction } from "@/lib/types";
import { toDateString } from "@/lib/format";
import RangePicker, { resolveRange, type RangeState } from "./RangePicker";
import StatTiles from "./StatTiles";
import DailyChart from "./DailyChart";
import CategoryBreakdown from "./CategoryBreakdown";
import TransactionList from "./TransactionList";
import AddExpense from "./AddExpense";
import CategoryManager from "./CategoryManager";
import SetupNotice from "./SetupNotice";

export default function Dashboard() {
  const [today] = useState(() => new Date());
  const todayStr = toDateString(today);

  const [range, setRange] = useState<RangeState>({ mode: "cycle", offset: 0 });
  const resolved = useMemo(() => resolveRange(range, today), [range, today]);

  const [categories, setCategories] = useState<Category[] | null>(null);
  const [transactions, setTransactions] = useState<Transaction[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;

    async function getJson(url: string) {
      const res = await fetch(url);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw { status: res.status, message: data.error };
      return data;
    }

    (async () => {
      try {
        const [cats, txs] = await Promise.all([
          getJson("/api/categories"),
          getJson(`/api/transactions?from=${resolved.from}&to=${resolved.to}`),
        ]);
        if (cancelled) return;
        setCategories(cats.categories);
        setTransactions(txs.transactions);
        setSetupNeeded(false);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        const e = err as { status?: number; message?: string };
        if (e.status === 503) setSetupNeeded(true);
        else setError(e.message ?? "Could not reach the server.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [resolved.from, resolved.to, reloadKey]);

  if (setupNeeded) return <SetupNotice onRetry={refresh} />;

  const loading = categories === null || transactions === null;

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-6 sm:pt-10">
      <header className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">
          <span aria-hidden className="mr-2">
            ฿
          </span>
          Spending
        </h1>
        <button
          onClick={() => setManagerOpen(true)}
          className="rounded-lg border border-edge bg-surface px-3 py-1.5 text-sm font-medium text-ink-2 transition-colors hover:bg-ghost hover:text-ink"
        >
          Categories
        </button>
      </header>

      <RangePicker state={range} onChange={setRange} today={today} />

      {error && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-edge bg-danger-soft px-4 py-3 text-sm text-ink">
          <span>{error}</span>
          <button
            onClick={refresh}
            className="shrink-0 font-medium text-accent hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !error ? (
        <div className="py-24 text-center text-sm text-muted">Loading…</div>
      ) : (
        transactions !== null &&
        categories !== null && (
          <>
            <StatTiles
              transactions={transactions}
              range={resolved}
              todayStr={todayStr}
            />

            <AddExpense
              categories={categories}
              todayStr={todayStr}
              onAdded={refresh}
              onManageCategories={() => setManagerOpen(true)}
            />

            <DailyChart
              transactions={transactions}
              range={resolved}
              todayStr={todayStr}
            />

            <CategoryBreakdown transactions={transactions} />

            <TransactionList
              transactions={transactions}
              todayStr={todayStr}
              onDeleted={refresh}
            />
          </>
        )
      )}

      {managerOpen && (
        <CategoryManager
          categories={categories ?? []}
          onClose={() => setManagerOpen(false)}
          onChanged={refresh}
        />
      )}
    </div>
  );
}
