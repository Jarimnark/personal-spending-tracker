"use client";

export default function SetupNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <div className="rounded-2xl border border-edge bg-surface p-6">
        <h1 className="text-lg font-semibold">
          <span aria-hidden className="mr-2">
            ฿
          </span>
          Spending — one step left
        </h1>
        <p className="mt-2 text-sm text-ink-2">
          The app can’t reach a database yet. Connect it to your Neon project:
        </p>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-ink-2">
          <li>
            Create a free project at{" "}
            <a
              href="https://neon.tech"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-accent hover:underline"
            >
              neon.tech
            </a>{" "}
            (or open an existing one).
          </li>
          <li>
            Copy the connection string from the project dashboard
            (Connect&nbsp;→&nbsp;Connection string).
          </li>
          <li>
            Put it in <code className="rounded bg-ghost px-1">.env.local</code>{" "}
            in the project root:
            <pre className="mt-1 overflow-x-auto rounded-lg bg-ghost p-3 text-xs">
              DATABASE_URL=postgresql://…your-neon-connection-string…
            </pre>
          </li>
          <li>Restart the dev server, then hit retry.</li>
        </ol>
        <p className="mt-3 text-xs text-muted">
          Tables are created automatically on first use — no migrations to run.
        </p>
        <button
          onClick={onRetry}
          className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90"
        >
          Retry connection
        </button>
      </div>
    </div>
  );
}
