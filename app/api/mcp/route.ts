import { createMcpHandler } from "mcp-handler";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db, DbNotConfiguredError } from "@/lib/db";
import { isValidDateString } from "@/lib/api-helpers";
import { eachDay } from "@/lib/cycle";
import { formatTHB } from "@/lib/format";
import { PERIODS, periodRange, todayString, type Period } from "@/lib/periods";
import { CATEGORY_COLOR_KEYS, type CategoryColorKey } from "@/lib/types";

function text(s: string) {
  return { content: [{ type: "text" as const, text: s }] };
}

function errorText(s: string) {
  return { content: [{ type: "text" as const, text: s }], isError: true };
}

function toolError(err: unknown) {
  if (err instanceof DbNotConfiguredError) {
    return errorText(
      "The spending tracker's database is not configured (DATABASE_URL is missing on the server). Ask the owner to set it to their Neon connection string.",
    );
  }
  console.error(err);
  return errorText("Something went wrong talking to the spending tracker.");
}

const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .optional();

/**
 * Resolve an explicit from/to pair or a named period to a date range.
 * Explicit dates win over the period; the default is the current
 * 25th-to-24th spending cycle.
 */
function resolveRange(args: { period?: Period; from?: string; to?: string }):
  | { from: string; to: string; label: string }
  | { error: string } {
  if (args.from || args.to) {
    if (!args.from || !args.to)
      return { error: "Provide both `from` and `to`, or neither." };
    if (!isValidDateString(args.from) || !isValidDateString(args.to))
      return { error: "Dates must be real dates in YYYY-MM-DD format." };
    if (args.from > args.to)
      return { error: "`from` must not be after `to`." };
    return { from: args.from, to: args.to, label: `${args.from} to ${args.to}` };
  }
  const period = args.period ?? "current_cycle";
  const r = periodRange(period);
  return { from: r.from, to: r.to, label: `${period} (${r.from} to ${r.to})` };
}

interface CategoryRow {
  id: number;
  name: string;
  color: string;
  tx_count: number;
}

async function fetchCategories(): Promise<CategoryRow[]> {
  const sql = await db();
  const rows = await sql`
    SELECT c.id, c.name, c.color, count(t.id)::int AS tx_count
    FROM categories c
    LEFT JOIN transactions t ON t.category_id = c.id
    GROUP BY c.id
    ORDER BY c.created_at, c.id
  `;
  return rows as CategoryRow[];
}

function categoryListText(categories: CategoryRow[]): string {
  if (categories.length === 0)
    return "No categories yet. Create one with the create_category tool.";
  return categories
    .map(
      (c) =>
        `- ${c.name} (id ${c.id}, colour ${c.color}, ${c.tx_count} transaction${c.tx_count === 1 ? "" : "s"})`,
    )
    .join("\n");
}

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "list_categories",
      {
        title: "List spending categories",
        description:
          "List the user's spending categories with their ids, colours, and transaction counts.",
        inputSchema: z.object({}),
      },
      async () => {
        try {
          return text(categoryListText(await fetchCategories()));
        } catch (err) {
          return toolError(err);
        }
      },
    );

    server.registerTool(
      "create_category",
      {
        title: "Create a spending category",
        description:
          "Create a new spending category. Colour is optional; an unused colour is picked automatically.",
        inputSchema: z.object({
          name: z.string().min(1).max(40).describe("Category name, e.g. Food"),
          color: z
            .enum(CATEGORY_COLOR_KEYS)
            .optional()
            .describe("Optional colour; defaults to the next unused one"),
        }),
      },
      async ({ name, color }) => {
        try {
          const trimmed = name.trim();
          if (!trimmed) return errorText("Category name is required.");
          const categories = await fetchCategories();
          const chosen: CategoryColorKey =
            color ??
            CATEGORY_COLOR_KEYS.find(
              (k) => !categories.some((c) => c.color === k),
            ) ??
            CATEGORY_COLOR_KEYS[0];
          const sql = await db();
          const rows = await sql`
            INSERT INTO categories (name, color)
            VALUES (${trimmed}, ${chosen})
            ON CONFLICT (name) DO NOTHING
            RETURNING id, name, color
          `;
          if (rows.length === 0)
            return errorText(`A category named “${trimmed}” already exists.`);
          return text(
            `Created category “${rows[0].name}” (id ${rows[0].id}, colour ${rows[0].color}).`,
          );
        } catch (err) {
          return toolError(err);
        }
      },
    );

    server.registerTool(
      "add_expense",
      {
        title: "Add an expense",
        description:
          "Record a spending transaction in Thai baht (THB). The category must already exist — use list_categories to see them or create_category to add one. Date defaults to today in the user's timezone.",
        inputSchema: z.object({
          amount: z
            .number()
            .positive()
            .max(9_999_999_999)
            .describe("Amount in THB, e.g. 120.50"),
          category: z
            .string()
            .describe("Name of an existing category (case-insensitive)"),
          date: dateField.describe(
            "Date of the expense as YYYY-MM-DD; defaults to today",
          ),
          description: z
            .string()
            .max(200)
            .optional()
            .describe("Short note, e.g. 'lunch at the mall'"),
        }),
      },
      async ({ amount, category, date, description }) => {
        try {
          if (date !== undefined && !isValidDateString(date))
            return errorText("`date` must be a real date in YYYY-MM-DD format.");
          const categories = await fetchCategories();
          const match = categories.find(
            (c) => c.name.toLowerCase() === category.trim().toLowerCase(),
          );
          if (!match) {
            return errorText(
              `No category named “${category}”. Existing categories:\n${categoryListText(categories)}\n\nUse create_category to add a new one, or pick an existing name.`,
            );
          }
          const occurredOn = date ?? todayString();
          const rounded = Math.round(amount * 100) / 100;
          const sql = await db();
          const rows = await sql`
            INSERT INTO transactions (category_id, amount, description, occurred_on)
            VALUES (${match.id}, ${rounded}, ${description?.trim() ?? ""}, ${occurredOn})
            RETURNING id
          `;
          return text(
            `Recorded ${formatTHB(rounded)} in ${match.name} on ${occurredOn}` +
              (description?.trim() ? ` — “${description.trim()}”` : "") +
              ` (transaction id ${rows[0].id}).`,
          );
        } catch (err) {
          return toolError(err);
        }
      },
    );

    server.registerTool(
      "spending_summary",
      {
        title: "Summarise spending",
        description:
          "Total spending, average per day, and a per-category breakdown for a period. Defaults to the current spending cycle, which runs from the 25th of one month to the 24th of the next. Pass `from`/`to` for a custom range instead.",
        inputSchema: z.object({
          period: z
            .enum(PERIODS)
            .optional()
            .describe("Named period; default current_cycle (25th to 24th)"),
          from: dateField.describe("Custom range start, YYYY-MM-DD"),
          to: dateField.describe("Custom range end, YYYY-MM-DD"),
        }),
      },
      async (args) => {
        try {
          const range = resolveRange(args);
          if ("error" in range) return errorText(range.error);
          const sql = await db();
          const rows = await sql`
            SELECT t.amount::float8 AS amount,
                   to_char(t.occurred_on, 'YYYY-MM-DD') AS date,
                   c.name AS category
            FROM transactions t
            JOIN categories c ON c.id = t.category_id
            WHERE t.occurred_on BETWEEN ${range.from} AND ${range.to}
          `;
          if (rows.length === 0)
            return text(`No spending recorded for ${range.label}.`);

          const total = rows.reduce((s, r) => s + (r.amount as number), 0);
          const today = todayString();
          const elapsed =
            eachDay({ from: range.from, to: range.to }).filter(
              (d) => d <= today,
            ).length || 1;

          const byCategory = new Map<string, { total: number; n: number }>();
          const byDay = new Map<string, number>();
          for (const r of rows) {
            const cat = byCategory.get(r.category as string) ?? {
              total: 0,
              n: 0,
            };
            cat.total += r.amount as number;
            cat.n += 1;
            byCategory.set(r.category as string, cat);
            byDay.set(
              r.date as string,
              (byDay.get(r.date as string) ?? 0) + (r.amount as number),
            );
          }

          const catLines = [...byCategory.entries()]
            .sort((a, b) => b[1].total - a[1].total)
            .map(
              ([name, v]) =>
                `- ${name}: ${formatTHB(v.total)} (${((v.total / total) * 100).toFixed(0)}%, ${v.n} transaction${v.n === 1 ? "" : "s"})`,
            )
            .join("\n");

          const topDays = [...byDay.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([d, v]) => `- ${d}: ${formatTHB(v)}`)
            .join("\n");

          return text(
            `Spending for ${range.label}:\n\n` +
              `Total: ${formatTHB(total)} across ${rows.length} transaction${rows.length === 1 ? "" : "s"}\n` +
              `Average per elapsed day: ${formatTHB(total / elapsed)}\n\n` +
              `By category:\n${catLines}\n\n` +
              `Highest-spend days:\n${topDays}`,
          );
        } catch (err) {
          return toolError(err);
        }
      },
    );

    server.registerTool(
      "list_transactions",
      {
        title: "List transactions",
        description:
          "List individual transactions for a period (default: the current 25th-to-24th spending cycle), newest first. Optionally filter by category name.",
        inputSchema: z.object({
          period: z
            .enum(PERIODS)
            .optional()
            .describe("Named period; default current_cycle"),
          from: dateField.describe("Custom range start, YYYY-MM-DD"),
          to: dateField.describe("Custom range end, YYYY-MM-DD"),
          category: z
            .string()
            .optional()
            .describe("Only show this category (case-insensitive name)"),
          limit: z.number().int().min(1).max(200).optional()
            .describe("Max rows to return; default 50"),
        }),
      },
      async (args) => {
        try {
          const range = resolveRange(args);
          if ("error" in range) return errorText(range.error);
          const limit = args.limit ?? 50;
          const categoryFilter = args.category?.trim().toLowerCase() ?? null;
          const sql = await db();
          const rows = await sql`
            SELECT t.id,
                   to_char(t.occurred_on, 'YYYY-MM-DD') AS date,
                   t.amount::float8 AS amount,
                   t.description,
                   c.name AS category
            FROM transactions t
            JOIN categories c ON c.id = t.category_id
            WHERE t.occurred_on BETWEEN ${range.from} AND ${range.to}
              AND (${categoryFilter}::text IS NULL OR lower(c.name) = ${categoryFilter})
            ORDER BY t.occurred_on DESC, t.created_at DESC, t.id DESC
            LIMIT ${limit + 1}
          `;
          if (rows.length === 0)
            return text(
              `No transactions for ${range.label}` +
                (args.category ? ` in category “${args.category}”` : "") +
                ".",
            );
          const truncated = rows.length > limit;
          const shown = rows.slice(0, limit);
          const lines = shown.map(
            (r) =>
              `- [id ${r.id}] ${r.date} · ${r.category} · ${formatTHB(r.amount as number)}` +
              (r.description ? ` · ${r.description}` : ""),
          );
          const total = shown.reduce((s, r) => s + (r.amount as number), 0);
          return text(
            `Transactions for ${range.label}` +
              (args.category ? ` in “${args.category}”` : "") +
              `:\n${lines.join("\n")}\n\nShown total: ${formatTHB(total)}` +
              (truncated
                ? `\n(Only the first ${limit} shown — raise \`limit\` or narrow the range for more.)`
                : ""),
          );
        } catch (err) {
          return toolError(err);
        }
      },
    );

    server.registerTool(
      "delete_transaction",
      {
        title: "Delete a transaction",
        description:
          "Delete one transaction by its id (shown by list_transactions and when an expense is added). Use this to undo a mistaken entry.",
        inputSchema: z.object({
          id: z.number().int().positive().describe("Transaction id"),
        }),
      },
      async ({ id }) => {
        try {
          const sql = await db();
          const rows = await sql`
            DELETE FROM transactions WHERE id = ${id}
            RETURNING id, amount::float8 AS amount,
                      to_char(occurred_on, 'YYYY-MM-DD') AS date
          `;
          if (rows.length === 0)
            return errorText(`No transaction with id ${id}.`);
          return text(
            `Deleted transaction ${id} (${formatTHB(rows[0].amount as number)} on ${rows[0].date}).`,
          );
        } catch (err) {
          return toolError(err);
        }
      },
    );
  },
  {
    serverInfo: { name: "spending-tracker", version: "1.0.0" },
    instructions:
      "Personal spending tracker in Thai baht (THB). Use add_expense to record spending, spending_summary / list_transactions to review it. Periods default to the user's spending cycle, which runs from the 25th of one month to the 24th of the next.",
  },
);

function isAuthorized(req: Request): boolean {
  const secret = process.env.MCP_SECRET;
  if (!secret) return true;
  const secretBuf = Buffer.from(secret);
  const candidates: string[] = [];
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) candidates.push(auth.slice(7));
  const key = new URL(req.url).searchParams.get("key");
  if (key) candidates.push(key);
  return candidates.some((c) => {
    const buf = Buffer.from(c);
    return buf.length === secretBuf.length && timingSafeEqual(buf, secretBuf);
  });
}

const guarded = (req: Request): Promise<Response> => {
  if (!isAuthorized(req)) {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          error:
            "Unauthorized. Send the MCP secret as 'Authorization: Bearer <secret>' or a '?key=<secret>' query parameter.",
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    );
  }
  return handler(req);
};

export { guarded as GET, guarded as POST, guarded as DELETE };
