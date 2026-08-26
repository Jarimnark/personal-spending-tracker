import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleRouteError, jsonError } from "@/lib/api-helpers";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const id = Number((await params).id);
    if (!Number.isInteger(id) || id <= 0)
      return jsonError(400, "Invalid transaction id.");

    const sql = await db();
    const rows = await sql`
      DELETE FROM transactions WHERE id = ${id} RETURNING id
    `;
    if (rows.length === 0) return jsonError(404, "Transaction not found.");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
