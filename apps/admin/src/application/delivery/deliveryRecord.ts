// 配信運用のメタデータ（編集がいつ更新され、いつ配信キャッシュへ適用されたか）。記事の中身ではなく
// admin の運用情報なので、ドメインエンティティ（Issue / OpinionMap）には載せずリポジトリが返す DTO
// として扱う。domain は D1 も MariaDB も知らないままでいられる。

/**
 * 集約 1 件ぶんの配信運用メタデータ（リポジトリが行から組み立てて返す DTO）。
 *
 * `updatedAt` と `lastPublishedAt` は**同じ時計・同じ精度**（ISO 8601 UTC・秒精度）で揃える。
 * 揃っていれば辞書順比較がそのまま時刻の前後比較になる。
 * @property id - 対象集約の ID（UUID 文字列）。
 * @property updatedAt - 編集元での最終更新日時（ISO 8601 UTC・秒精度）。
 * @property lastPublishedAt - 配信キャッシュ(D1) への最終適用日時（ISO 8601 UTC・秒精度）。
 *   一度も配信していなければ `null`。
 */
export interface DeliveryRecord {
  id: string;
  updatedAt: string;
  lastPublishedAt: string | null;
}
