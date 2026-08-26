"use client";

import { useEffect, useRef, useState } from "react";
import {
  CATEGORY_COLOR_KEYS,
  type Category,
  type CategoryColorKey,
} from "@/lib/types";

function nextFreeColor(categories: Category[]): CategoryColorKey {
  const used = new Set(categories.map((c) => c.color));
  return CATEGORY_COLOR_KEYS.find((k) => !used.has(k)) ?? CATEGORY_COLOR_KEYS[0];
}

function ColorSwatches({
  value,
  onChange,
}: {
  value: CategoryColorKey;
  onChange: (c: CategoryColorKey) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Colour">
      {CATEGORY_COLOR_KEYS.map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={value === k}
          aria-label={k}
          onClick={() => onChange(k)}
          className={`h-7 w-7 rounded-full transition-transform ${
            value === k
              ? "scale-110 ring-2 ring-[var(--ink)] ring-offset-2 ring-offset-[var(--surface)]"
              : "hover:scale-105"
          }`}
          style={{ background: `var(--cat-${k})` }}
        />
      ))}
    </div>
  );
}

export default function CategoryManager({
  categories,
  onClose,
  onChanged,
}: {
  categories: Category[];
  onClose: () => void;
  onChanged: () => Promise<void> | void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState<CategoryColorKey>(() =>
    nextFreeColor(categories),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState<CategoryColorKey>("blue");
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function api(path: string, init: RequestInit): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(path, {
        headers: { "Content-Type": "application/json" },
        ...init,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Something went wrong.");
      }
      await onChanged();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const ok = await api("/api/categories", {
      method: "POST",
      body: JSON.stringify({ name: name.trim(), color }),
    });
    if (ok) {
      setName("");
      setColor(
        nextFreeColor([
          ...categories,
          { id: -1, name, color, txCount: 0 },
        ]),
      );
      nameRef.current?.focus();
    }
  }

  function startEdit(c: Category) {
    setEditing(c.id);
    setEditName(c.name);
    setEditColor(c.color);
    setError(null);
  }

  async function saveEdit(id: number) {
    if (!editName.trim()) return;
    const ok = await api(`/api/categories/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ name: editName.trim(), color: editColor }),
    });
    if (ok) setEditing(null);
  }

  async function remove(c: Category) {
    await api(`/api/categories/${c.id}`, { method: "DELETE" });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Manage categories"
    >
      <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-surface p-5 shadow-xl sm:max-w-md sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Categories</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg px-2 py-1 text-ink-2 hover:bg-ghost hover:text-ink"
          >
            ✕
          </button>
        </div>

        <form
          onSubmit={create}
          className="mb-5 rounded-xl border border-edge bg-page p-3"
        >
          <label className="mb-2 block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">
              New category
            </span>
            <input
              ref={nameRef}
              type="text"
              value={name}
              maxLength={40}
              placeholder="e.g. Food, Transport, Rent"
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-edge bg-surface px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ColorSwatches value={color} onChange={setColor} />
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Add
            </button>
          </div>
        </form>

        {error && (
          <p role="alert" className="mb-3 text-sm text-danger">
            {error}
          </p>
        )}

        {categories.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">
            No categories yet — add your first one above.
          </p>
        ) : (
          <ul className="space-y-1">
            {categories.map((c) =>
              editing === c.id ? (
                <li
                  key={c.id}
                  className="rounded-xl border border-edge bg-page p-3"
                >
                  <input
                    type="text"
                    value={editName}
                    maxLength={40}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        saveEdit(c.id);
                      }
                    }}
                    className="mb-2 w-full rounded-lg border border-edge bg-surface px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <ColorSwatches value={editColor} onChange={setEditColor} />
                    <span className="flex gap-1.5">
                      <button
                        onClick={() => setEditing(null)}
                        className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-2 hover:bg-ghost"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => saveEdit(c.id)}
                        disabled={busy || !editName.trim()}
                        className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-accent-ink disabled:opacity-40"
                      >
                        Save
                      </button>
                    </span>
                  </div>
                </li>
              ) : (
                <li
                  key={c.id}
                  className="group flex items-center gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-ghost"
                >
                  <span
                    aria-hidden
                    className="h-4 w-4 shrink-0 rounded-full"
                    style={{ background: `var(--cat-${c.color})` }}
                  />
                  <span className="min-w-0 grow truncate text-sm font-medium">
                    {c.name}
                  </span>
                  <span className="shrink-0 text-xs text-muted">
                    {c.txCount === 0
                      ? "unused"
                      : `${c.txCount} tx`}
                  </span>
                  <button
                    onClick={() => startEdit(c)}
                    className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-ink-2 opacity-0 transition-opacity hover:bg-accent-soft hover:text-accent focus:opacity-100 group-hover:opacity-100"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => remove(c)}
                    disabled={busy || c.txCount > 0}
                    title={
                      c.txCount > 0
                        ? "Has transactions — delete or re-categorise them first"
                        : "Delete category"
                    }
                    className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-ink-2 opacity-0 transition-opacity hover:bg-danger-soft hover:text-danger focus:opacity-100 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-ink-2 group-hover:opacity-100"
                  >
                    Delete
                  </button>
                </li>
              ),
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
