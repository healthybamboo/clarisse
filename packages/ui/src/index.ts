// 公開面（barrel）。consumer は `@clarisse/ui` からのみ import する。
// CSS は package.json の exports から `@clarisse/ui/theme.css` / `@clarisse/ui/styles.css` を読む。

export type { StatusBadgeProps } from "./statusBadge/StatusBadge";
export { StatusBadge } from "./statusBadge/StatusBadge";
