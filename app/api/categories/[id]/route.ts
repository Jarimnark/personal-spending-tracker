import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleRouteError, jsonError } from "@/lib/api-helpers";
import { isCategoryColor } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const id = parseId((await params).id);
    if (!id) return jsonError(400, "Invalid category id.");

    const body = await req.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.trim() : null;
    const color = body?.color ?? null;

    if (name !== null && (!name || name.length > 40))
      return jsonError(400, "Category name must be 1–40 characters.");
    if (color !== null && !isCategoryColor(color))
      return jsonError(400, "Invalid category color.");
    if (name === null && color === null)
      return jsonError(400, "Nothing to update.");

    const sql = await db();
    const rows = await sql`
      UPDATE categories
      SET name = coalesce(${name}, name),
          color = coalesce(${color}, color)
      WHERE id = ${id}
      RETURNING id, name, color
    `;
    if (rows.length === 0) return jsonError(404, "Category not found.");
    return NextResponse.json({ category: rows[0] });
  } catch (err) {
    if (
      err instanceof Error &&
      err.message.includes("categories_name_unique")
    ) {
      return jsonError(409, "A category with that name already exists.");
    }
    return handleRouteError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const id = parseId((await params).id);
    if (!id) return jsonError(400, "Invalid category id.");

    const sql = await db();
    const used = await sql`
      SELECT count(*)::int AS n FROM transactions WHERE category_id = ${id}
    `;
    if (used[0].n > 0) {
      return jsonError(
        409,
        `This category has ${used[0].n} transaction${used[0].n === 1 ? "" : "s"}. Delete or re-categorise them first.`,
      );
    }
    const rows = await sql`
      DELETE FROM categories WHERE id = ${id} RETURNING id
    `;
    if (rows.length === 0) return jsonError(404, "Category not found.");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
