import type { ReactNode } from "react";

/**
 * ページ見出し（見出し＋説明＋右寄せアクション）。
 * @param props.title - 画面名。
 * @param props.description - 画面の役割を 1 文で述べる説明。省略可。
 * @param props.actions - 右端に並べる操作（ボタン/リンク）。省略可。
 * @returns ページ見出しの React 要素。
 */
export function PageHead({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="phead">
      <div className="t">
        <h1>{title}</h1>
        {description === undefined ? null : <p>{description}</p>}
      </div>
      {actions === undefined ? null : <div className="actions">{actions}</div>}
    </div>
  );
}
