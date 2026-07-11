import type { FC } from "react";

/**
 * {@link StatusBadge} のプロパティ。
 * @property ok 状態が正常なら `true`（緑ドット）、異常なら `false`（赤ドット）。
 * @property label ドット右に表示するラベル文字列。
 */
export interface StatusBadgeProps {
  ok: boolean;
  label: string;
}

/**
 * 状態を示す汎用バッジ（ドット＋ラベル）。web/admin 共通の表示部品。
 *
 * スタイルは CSS Modules に依存せずプレーンなクラス名（`status` / `status--ok` 等）を出力する。
 * 実 CSS は `@clarisse/ui/styles.css`、色トークンは `@clarisse/ui/theme.css` を各アプリが読み込む。
 * @param props - {@link StatusBadgeProps}。
 * @returns 状態バッジの React 要素。
 */
export const StatusBadge: FC<StatusBadgeProps> = ({ ok, label }) => (
  <span className={`status ${ok ? "status--ok" : "status--bad"}`}>
    <span className="status__dot" />
    {label}
  </span>
);
