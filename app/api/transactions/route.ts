import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  handleRouteError,
  isValidDateString,
  jsonError,
} from "@/lib/api-helpers";

export async function GET(req: NextRequest) {
  try {
    const from = req.nextUrl.searchParams.get("from");
    const to = req.nextUrl.searchParams.get("to");
    if (!isValidDateString(from) || !isValidDateString(to))
      return jsonError(400, "Provide from and to as YYYY-MM-DD.");
    if (from > to) return jsonError(400, "from must not be after to.");

    const sql = await db();
    const rows = await sql`
      SELECT t.id,
             to_char(t.occurred_on, 'YYYY-MM-DD') AS date,
             t.amount::float8 AS amount,
             t.description,
             c.id AS category_id,
             c.name AS category_name,
             c.color AS category_color
      FROM transactions t
      JOIN categories c ON c.id = t.category_id
      WHERE t.occurred_on BETWEEN ${from} AND ${to}
      ORDER BY t.occurred_on DESC, t.created_at DESC, t.id DESC
    `;
    return NextResponse.json({
      transactions: rows.map((r) => ({
        id: r.id,
        date: r.date,
        amount: r.amount,
        description: r.description,
        categoryId: r.category_id,
        categoryName: r.category_name,
        categoryColor: r.category_color,
      })),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const date = body?.date;
    const categoryId = body?.categoryId;
    const amount = body?.amount;
    const description =
      typeof body?.description === "string" ? body.description.trim() : "";

    if (!isValidDateString(date))
      return jsonError(400, "Provide date as YYYY-MM-DD.");
    if (!Number.isInteger(categoryId) || categoryId <= 0)
      return jsonError(400, "Pick a category.");
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0)
      return jsonError(400, "Amount must be a positive number.");
    if (amount > 9_999_999_999)
      return jsonError(400, "Amount is too large.");
    if (description.length > 200)
      return jsonError(400, "Description must be 200 characters or fewer.");

    const rounded = Math.round(amount * 100) / 100;

    const sql = await db();
    const rows = await sql`
      INSERT INTO transactions (category_id, amount, description, occurred_on)
      VALUES (${categoryId}, ${rounded}, ${description}, ${date})
      RETURNING id,
                to_char(occurred_on, 'YYYY-MM-DD') AS date,
                amount::float8 AS amount,
                description
    `;
    return NextResponse.json({ transaction: rows[0] }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message.includes("transactions_category_id_fkey")) {
      return jsonError(400, "That category no longer exists.");
    }
    return handleRouteError(err);
  }
}
