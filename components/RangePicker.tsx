"use client";

import { useMemo, useRef, useState } from "react";
import {
  cycleRange,
  monthRange,
  trailingRange,
  type DateRange,
} from "@/lib/cycle";
import { formatRangeLabel } from "@/lib/format";

export type RangeState =
  | { mode: "cycle" | "month" | "last7" | "last30"; offset: number }
  | { mode: "custom"; offset: 0; custom: DateRange };

const PRESETS = [
  { mode: "cycle", label: "Cycle (25th–24th)", short: "Cycle" },
  { mode: "month", label: "Calendar month", short: "Month" },
  { mode: "last7", label: "Last 7 days", short: "7 days" },
  { mode: "last30", label: "Last 30 days", short: "30 days" },
  { mode: "custom", label: "Custom range…", short: "Custom" },
] as const;

export function resolveRange(state: RangeState, today: Date): DateRange {
  switch (state.mode) {
    case "cycle":
      return cycleRange(today, state.offset);
    case "month":
      return monthRange(today, state.offset);
    case "last7":
      return trailingRange(today, 7, state.offset);
    case "last30":
      return trailingRange(today, 30, state.offset);
    case "custom":
      return state.custom;
  }
}

export default function RangePicker({
  state,
  onChange,
  today,
}: {
  state: RangeState;
  onChange: (s: RangeState) => void;
  today: Date;
}) {
  const range = useMemo(() => resolveRange(state, today), [state, today]);
  const [customDraft, setCustomDraft] = useState<DateRange>(range);
  const customFromRef = useRef<HTMLInputElement>(null);

  const isCurrent = state.mode !== "custom" && state.offset === 0;

  function shift(delta: number) {
    if (state.mode === "custom") return;
    onChange({ mode: state.mode, offset: state.offset + delta });
  }

  function pickPreset(mode: (typeof PRESETS)[number]["mode"]) {
    if (mode === "custom") {
      setCustomDraft(range);
      onChange({ mode: "custom", offset: 0, custom: range });
      setTimeout(() => customFromRef.current?.focus(), 0);
    } else {
      onChange({ mode, offset: 0 });
    }
  }

  function applyCustom(next: Partial<DateRange>) {
    const merged = { ...customDraft, ...next };
    setCustomDraft(merged);
    if (merged.from && merged.to && merged.from <= merged.to) {
      onChange({ mode: "custom", offset: 0, custom: merged });
    }
  }

  return (
    <section aria-label="Date range" className="mb-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-xl border border-edge bg-surface">
          <button
            aria-label="Previous period"
            onClick={() => shift(-1)}
            disabled={state.mode === "custom"}
            className="rounded-l-xl px-3 py-2 text-ink-2 transition-colors hover:bg-ghost hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            ‹
          </button>
          <span className="min-w-[13ch] px-1 text-center text-sm font-medium tabular-nums">
            {formatRangeLabel(range.from, range.to)}
          </span>
          <button
            aria-label="Next period"
            onClick={() => shift(1)}
            disabled={state.mode === "custom" || isCurrent}
            className="rounded-r-xl px-3 py-2 text-ink-2 transition-colors hover:bg-ghost hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            ›
          </button>
        </div>

        {!isCurrent && state.mode !== "custom" && (
          <button
            onClick={() => onChange({ mode: state.mode, offset: 0 })}
            className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-accent transition-colors hover:bg-accent-soft"
          >
            Back to now
          </button>
        )}

        <div className="ml-auto flex flex-wrap gap-1 rounded-xl border border-edge bg-surface p-1">
          {PRESETS.map((p) => (
            <button
              key={p.mode}
              onClick={() => pickPreset(p.mode)}
              aria-pressed={state.mode === p.mode}
              title={p.label}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                state.mode === p.mode
                  ? "bg-accent text-accent-ink"
                  : "text-ink-2 hover:bg-ghost hover:text-ink"
              }`}
            >
              {p.short}
            </button>
          ))}
        </div>
      </div>

      {state.mode === "custom" && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-2 text-ink-2">
            From
            <input
              ref={customFromRef}
              type="date"
              value={customDraft.from}
              max={customDraft.to || undefined}
              onChange={(e) => applyCustom({ from: e.target.value })}
              className="rounded-lg border border-edge bg-surface px-2 py-1.5 text-ink"
            />
          </label>
          <label className="flex items-center gap-2 text-ink-2">
            to
            <input
              type="date"
              value={customDraft.to}
              min={customDraft.from || undefined}
              onChange={(e) => applyCustom({ to: e.target.value })}
              className="rounded-lg border border-edge bg-surface px-2 py-1.5 text-ink"
            />
          </label>
        </div>
      )}
    </section>
  );
}
