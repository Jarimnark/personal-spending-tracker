export const CATEGORY_COLOR_KEYS = [
  "blue",
  "orange",
  "aqua",
  "yellow",
  "magenta",
  "green",
  "violet",
  "red",
] as const;

export type CategoryColorKey = (typeof CATEGORY_COLOR_KEYS)[number];

export function isCategoryColor(v: unknown): v is CategoryColorKey {
  return (
    typeof v === "string" &&
    (CATEGORY_COLOR_KEYS as readonly string[]).includes(v)
  );
}

export interface Category {
  id: number;
  name: string;
  color: CategoryColorKey;
  txCount: number;
}

export interface Transaction {
  id: number;
  date: string; // YYYY-MM-DD
  amount: number;
  description: string;
  categoryId: number;
  categoryName: string;
  categoryColor: CategoryColorKey;
}
