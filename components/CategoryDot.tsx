import type { CategoryColorKey } from "@/lib/types";

export default function CategoryDot({
  color,
  size = 10,
}: {
  color: CategoryColorKey;
  size?: number;
}) {
  return (
    <span
      aria-hidden
      className="inline-block shrink-0 rounded-full"
      style={{
        width: size,
        height: size,
        background: `var(--cat-${color})`,
      }}
    />
  );
}
