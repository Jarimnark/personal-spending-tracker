"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Transaction } from "@/lib/types";
import { eachDay, type DateRange } from "@/lib/cycle";
import { formatDayMonth, formatTHB, parseDateString } from "@/lib/format";

function useContainerWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      setWidth(entries[0].contentRect.width);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return { ref, width };
}

/** Round up to a "nice" axis maximum: 1/2/2.5/5 × 10^k. */
function niceMax(v: number): number {
  if (v <= 0) return 100;
  const mag = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) {
    if (v <= m * mag) return m * mag;
  }
  return 10 * mag;
}

const compact = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const H = 180;
const PAD_TOP = 8;
const PAD_BOTTOM = 22;
const PAD_LEFT = 8;
const PAD_RIGHT = 44;

export default function DailyChart({
  transactions,
  range,
  todayStr,
}: {
  transactions: Transaction[];
  range: DateRange;
  todayStr: string;
}) {
  const { ref, width } = useContainerWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const days = useMemo(() => eachDay(range), [range]);
  const totals = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of transactions) {
      map.set(t.date, (map.get(t.date) ?? 0) + t.amount);
    }
    return days.map((d) => map.get(d) ?? 0);
  }, [transactions, days]);

  const max = niceMax(Math.max(...totals, 0));
  const plotW = Math.max(width - PAD_LEFT - PAD_RIGHT, 0);
  const plotH = H - PAD_TOP - PAD_BOTTOM;
  const n = days.length;
  const slot = n > 0 ? plotW / n : 0;
  const gap = Math.min(2, slot * 0.2);
  const barW = Math.max(slot - gap, 1);

  const baselineY = PAD_TOP + plotH;

  function barPath(i: number, value: number): string {
    const x = PAD_LEFT + i * slot + gap / 2;
    const h = (value / max) * plotH;
    const topY = baselineY - h;
    const r = Math.min(4, barW / 2, h);
    return [
      `M ${x} ${baselineY}`,
      `L ${x} ${topY + r}`,
      `Q ${x} ${topY} ${x + r} ${topY}`,
      `L ${x + barW - r} ${topY}`,
      `Q ${x + barW} ${topY} ${x + barW} ${topY + r}`,
      `L ${x + barW} ${baselineY}`,
      "Z",
    ].join(" ");
  }

  // Label roughly 5 ticks: first, last, and evenly spaced days between.
  const tickEvery = Math.max(1, Math.ceil(n / 5));
  const ticks = days
    .map((d, i) => ({ d, i }))
    .filter(
      ({ i }) =>
        i === n - 1 ||
        (i % tickEvery === 0 && n - 1 - i >= tickEvery * 0.6),
    );

  const gridValues = [max / 3, (2 * max) / 3, max];
  const hoverData =
    hover !== null && hover >= 0 && hover < n
      ? { date: days[hover], value: totals[hover] }
      : null;

  return (
    <section
      aria-label="Spending per day"
      className="mb-4 rounded-2xl border border-edge bg-surface p-4"
    >
      <h2 className="mb-2 text-sm font-semibold">Spending per day</h2>
      <div ref={ref} className="relative">
        {width > 0 && (
          <svg
            width={width}
            height={H}
            role="img"
            aria-label={`Daily spending from ${formatDayMonth(range.from)} to ${formatDayMonth(range.to)}`}
            onMouseLeave={() => setHover(null)}
          >
            {/* hairline grid + right-side tick labels */}
            {gridValues.map((v) => {
              const y = baselineY - (v / max) * plotH;
              return (
                <g key={v}>
                  <line
                    x1={PAD_LEFT}
                    x2={PAD_LEFT + plotW}
                    y1={y}
                    y2={y}
                    stroke="var(--grid)"
                    strokeWidth={1}
                  />
                  <text
                    x={PAD_LEFT + plotW + 6}
                    y={y + 3.5}
                    fontSize={10}
                    fill="var(--muted)"
                  >
                    ฿{compact.format(v)}
                  </text>
                </g>
              );
            })}

            {/* baseline */}
            <line
              x1={PAD_LEFT}
              x2={PAD_LEFT + plotW}
              y1={baselineY}
              y2={baselineY}
              stroke="var(--baseline)"
              strokeWidth={1}
            />

            {/* bars */}
            {totals.map(
              (v, i) =>
                v > 0 && (
                  <path
                    key={days[i]}
                    d={barPath(i, v)}
                    fill="var(--accent)"
                    opacity={hover === null || hover === i ? 1 : 0.45}
                  />
                ),
            )}

            {/* today marker */}
            {days.includes(todayStr) && (
              <text
                x={PAD_LEFT + days.indexOf(todayStr) * slot + slot / 2}
                y={baselineY + 16}
                fontSize={10}
                fontWeight={600}
                textAnchor="middle"
                fill="var(--accent)"
              >
                today
              </text>
            )}

            {/* x tick labels (skip any that collide with the today marker) */}
            {ticks.map(({ d, i }) => {
              const todayIdx = days.indexOf(todayStr);
              if (todayIdx >= 0 && Math.abs(i - todayIdx) * slot < 30)
                return null;
              return (
                <text
                  key={d}
                  x={PAD_LEFT + i * slot + slot / 2}
                  y={baselineY + 16}
                  fontSize={10}
                  textAnchor="middle"
                  fill="var(--muted)"
                >
                  {parseDateString(d).getDate()}
                </text>
              );
            })}

            {/* full-height hover targets */}
            {days.map((d, i) => (
              <rect
                key={d}
                x={PAD_LEFT + i * slot}
                y={PAD_TOP}
                width={slot}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
              />
            ))}
          </svg>
        )}

        {hoverData && width > 0 && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-y-full rounded-lg border border-edge bg-surface px-2.5 py-1.5 text-xs shadow-sm"
            style={{
              left: Math.min(
                Math.max(PAD_LEFT + hover! * slot + slot / 2 - 50, 0),
                width - 110,
              ),
              top: Math.max(
                baselineY - (hoverData.value / max) * plotH - 6,
                26,
              ),
            }}
          >
            <div className="font-medium text-ink">
              {formatDayMonth(hoverData.date)}
            </div>
            <div className="tabular-nums text-ink-2">
              {formatTHB(hoverData.value)}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
