# ฿ Personal Spending Tracker

A personal spending tracker in **Thai baht (THB)**, backed by a
[Neon](https://neon.tech) serverless Postgres database.

- **Quick entry** — date, category, amount, optional description; today/yesterday
  shortcuts; the form keeps your category selected so logging several expenses
  in a row is fast.
- **Your own categories** — create, rename, recolour, and delete them from the
  Categories dialog (8 colour-blind-safe colours).
- **Dashboard** — total spent, average per elapsed day, spending-per-day chart,
  and a per-category breakdown for the selected period.
- **25th → 24th cycle by default** — the date range defaults to the spending
  cycle that runs from the 25th of one month to the 24th of the next, with
  ‹ › arrows to step through past cycles. Calendar month, last 7/30 days, and
  fully custom ranges are one click away.
- Light and dark mode follow your system setting.

## Stack

Next.js (App Router) · React · Tailwind CSS · `@neondatabase/serverless`

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a (free) Neon project at [neon.tech](https://neon.tech) and copy the
   connection string from **Connect → Connection string**.

3. Create `.env.local` in the project root (see `.env.example`):

   ```bash
   DATABASE_URL=postgresql://user:password@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require
   ```

4. Run it:

   ```bash
   npm run dev
   ```

   Open http://localhost:3000. The `categories` and `transactions` tables are
   created automatically on first use — there are no migrations to run.

If `DATABASE_URL` is missing the app shows a setup screen with these same
steps instead of crashing.

## Deployment

Works anywhere Next.js runs (Vercel, Netlify, a Node server). Set the
`DATABASE_URL` environment variable in your hosting provider to the same Neon
connection string.

> **Note:** the app has no authentication — anyone with the URL can read and
> write your data. Keep deployments private (e.g. Vercel deployment
> protection) or add auth before sharing the link.

## API

| Method & path | Purpose |
| --- | --- |
| `GET /api/categories` | List categories with transaction counts |
| `POST /api/categories` | Create a category `{name, color}` |
| `PATCH /api/categories/:id` | Rename / recolour a category |
| `DELETE /api/categories/:id` | Delete a category (blocked while it has transactions) |
| `GET /api/transactions?from&to` | List transactions in a date range (inclusive) |
| `POST /api/transactions` | Add a transaction `{date, categoryId, amount, description}` |
| `DELETE /api/transactions/:id` | Delete a transaction |

Amounts are stored as `numeric(12,2)` — satang-precise THB.
