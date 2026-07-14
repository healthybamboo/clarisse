// 公開ライフサイクルを表す共有 VO。Issue・OpinionMap・Article・共有マスタ（Category/Outlet）が
// 横断的に使う。編集元(MariaDB) では全状態を持ち、配信キャッシュ(D1) には Published のみ写す。

/**
 * 公開状態。
 *
 * - `Draft` … 編集中。配信キャッシュ(D1) には写さない。
 * - `Published` … 公開済み。この状態の行だけが配信キャッシュに存在しうる。
 * - `Archived` … 取り下げ済み。配信キャッシュからは除去される。
 */
export const PublishStatus = {
  Draft: "DRAFT",
  Published: "PUBLISHED",
  Archived: "ARCHIVED",
} as const;

/**
 * {@link PublishStatus} の値ユニオン（`"DRAFT" | "PUBLISHED" | "ARCHIVED"`）。
 */
export type PublishStatus = (typeof PublishStatus)[keyof typeof PublishStatus];

/**
 * 公開済み（配信キャッシュに写す対象）かどうかを判定する。
 * @param status - 判定対象の公開状態。
 * @returns `Published` のときだけ `true`。
 */
export function isPublished(status: PublishStatus): boolean {
  return status === PublishStatus.Published;
}
