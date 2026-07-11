import { createElement, type FC } from "react";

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
 * **JSX を使わず `createElement` で組む。** このパッケージはビルドせずソースのまま配布され、
 * consumer 側の JSX ランタイム設定が食い違うため（web=React / admin=`hono/jsx`）、JSX を書くと
 * admin の `tsx`(esbuild) がクラシック変換して `React is not defined` になる。`createElement` なら
 * JSX トランスパイルに依存せず、どのツールチェーンでも同じ結果になる。
 *
 * スタイルは CSS Modules に依存せずプレーンなクラス名（`status` / `status--ok` 等）を出力する。
 * 実 CSS は `@clarisse/ui/styles.css`、色トークンは `@clarisse/ui/theme.css` を各アプリが読み込む。
 * @param props - {@link StatusBadgeProps}。
 * @returns 状態バッジの React 要素。
 */
export const StatusBadge: FC<StatusBadgeProps> = ({ ok, label }) =>
  createElement(
    "span",
    { className: `status ${ok ? "status--ok" : "status--bad"}` },
    createElement("span", { className: "status__dot" }),
    label,
  );
