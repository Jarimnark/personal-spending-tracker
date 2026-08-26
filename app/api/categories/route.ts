import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleRouteError, jsonError } from "@/lib/api-helpers";
import { isCategoryColor } from "@/lib/types";

export async function GET() {
  try {
    const sql = await db();
    const rows = await sql`
      SELECT c.id, c.name, c.color, count(t.id)::int AS tx_count
      FROM categories c
      LEFT JOIN transactions t ON t.category_id = c.id
      GROUP BY c.id
      ORDER BY c.created_at, c.id
    `;
    return NextResponse.json({
      categories: rows.map((r) => ({
        id: r.id,
        name: r.name,
        color: r.color,
        txCount: r.tx_count,
      })),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const color = body?.color;

    if (!name) return jsonError(400, "Category name is required.");
    if (name.length > 40)
      return jsonError(400, "Category name must be 40 characters or fewer.");
    if (!isCategoryColor(color))
      return jsonError(400, "Invalid category color.");

    const sql = await db();
    const rows = await sql`
      INSERT INTO categories (name, color)
      VALUES (${name}, ${color})
      ON CONFLICT (name) DO NOTHING
      RETURNING id, name, color
    `;
    if (rows.length === 0)
      return jsonError(409, `A category named “${name}” already exists.`);

    return NextResponse.json(
      { category: { ...rows[0], txCount: 0 } },
      { status: 201 },
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
