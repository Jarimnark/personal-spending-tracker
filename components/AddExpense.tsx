"use client";

import { useRef, useState } from "react";
import type { Category } from "@/lib/types";
import { toDateString } from "@/lib/format";
import CategoryDot from "./CategoryDot";

export default function AddExpense({
  categories,
  todayStr,
  onAdded,
  onManageCategories,
}: {
  categories: Category[];
  todayStr: string;
  onAdded: () => Promise<void> | void;
  onManageCategories: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [date, setDate] = useState(todayStr);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);

  // Ignore a selection whose category has since been deleted.
  const selectedId =
    categoryId !== null && categories.some((c) => c.id === categoryId)
      ? categoryId
      : null;

  const yesterday = (() => {
    const [y, m, d] = todayStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() - 1);
    return toDateString(dt);
  })();

  const parsedAmount = Number(amount);
  const canSubmit =
    !saving &&
    selectedId !== null &&
    amount.trim() !== "" &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          categoryId: selectedId,
          amount: parsedAmount,
          description: description.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not save.");
      setAmount("");
      setDescription("");
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1500);
      amountRef.current?.focus();
      await onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  if (categories.length === 0) {
    return (
      <section className="mb-4 rounded-2xl border border-edge bg-surface px-4 py-6 text-center">
        <p className="text-sm text-ink-2">
          Create a category first — expenses are grouped by category.
        </p>
        <button
          onClick={onManageCategories}
          className="mt-3 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90"
        >
          + Create your first category
        </button>
      </section>
    );
  }

  return (
    <section aria-label="Add expense" className="mb-4">
      <form
        onSubmit={submit}
        className="rounded-2xl border border-edge bg-surface p-4"
      >
        <div className="flex flex-wrap items-end gap-3">
          <label className="grow basis-40">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">
              Amount (฿)
            </span>
            <input
              ref={amountRef}
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-edge bg-page px-3 py-2.5 text-2xl font-semibold tabular-nums outline-none focus:border-[var(--accent)]"
              aria-label="Amount in Thai baht"
            />
          </label>

          <label className="basis-40 grow sm:grow-0">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">
              Date
            </span>
            <input
              type="date"
              value={date}
              max={todayStr}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-edge bg-page px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
            />
          </label>

          <div className="flex gap-1 pb-0.5">
            <button
              type="button"
              onClick={() => setDate(todayStr)}
              aria-pressed={date === todayStr}
              className={`rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                date === todayStr
                  ? "bg-accent-soft text-accent"
                  : "text-ink-2 hover:bg-ghost"
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setDate(yesterday)}
              aria-pressed={date === yesterday}
              className={`rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                date === yesterday
                  ? "bg-accent-soft text-accent"
                  : "text-ink-2 hover:bg-ghost"
              }`}
            >
              Yesterday
            </button>
          </div>
        </div>

        <fieldset className="mt-3">
          <legend className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">
            Category
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => {
              const selected = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryId(c.id)}
                  aria-pressed={selected}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                    selected
                      ? "border-[var(--accent)] bg-accent-soft text-ink"
                      : "border-edge bg-page text-ink-2 hover:bg-ghost hover:text-ink"
                  }`}
                >
                  <CategoryDot color={c.color} />
                  {c.name}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onManageCategories}
              className="rounded-full border border-dashed border-edge px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-ghost hover:text-ink"
              title="Manage categories"
            >
              + New
            </button>
          </div>
        </fieldset>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            type="text"
            placeholder="Description (optional)"
            value={description}
            maxLength={200}
            onChange={(e) => setDescription(e.target.value)}
            className="min-w-0 grow rounded-xl border border-edge bg-page px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? "Saving…" : savedFlash ? "Saved ✓" : "Add expense"}
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
