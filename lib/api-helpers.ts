import { NextResponse } from "next/server";
import { DbNotConfiguredError } from "./db";

export function jsonError(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

export function handleRouteError(err: unknown) {
  if (err instanceof DbNotConfiguredError) {
    return jsonError(
      503,
      "Database is not configured. Set the DATABASE_URL environment variable to your Neon connection string.",
    );
  }
  console.error(err);
  return jsonError(500, "Something went wrong on the server.");
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateString(s: unknown): s is string {
  if (typeof s !== "string" || !DATE_RE.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}
