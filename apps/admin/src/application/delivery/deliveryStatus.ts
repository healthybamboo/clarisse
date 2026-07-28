import type { DeliveryRecord } from "./deliveryRecord.ts";

/**
 * 編集内容が配信キャッシュ(D1) に反映されているかの状態。
 */
export enum DeliveryState {
  /** 一度も配信していない（reader には出ていない）。 */
  Undelivered = "undelivered",
  /** 配信済みだが、その後に編集された（＝要再配信）。 */
  Stale = "stale",
  /** 最新の編集内容が配信済み。 */
  UpToDate = "up_to_date",
}

/**
 * 画面に出す配信状態（判定結果 ＋ 判定に使った時刻）。
 * @property state - 判定した {@link DeliveryState}。
 * @property updatedAt - 編集元での最終更新日時（ISO 8601 UTC・秒精度）。
 * @property lastPublishedAt - 配信キャッシュへの最終適用日時（ISO 8601 UTC・秒精度）。未配信なら `null`。
 */
export interface DeliveryStatus {
  state: DeliveryState;
  updatedAt: string;
  lastPublishedAt: string | null;
}

/**
 * 配信運用メタデータから配信状態を判定する（純粋関数）。
 *
 * 判定は「最終更新日時 と 最終適用日時 の前後」だけで決まる。両者は同じ精度の ISO 8601 UTC
 * 文字列なので辞書順で比較する。**同時刻は適用済みとみなす**（publish は同一時刻を両方の列へ
 * 書くため、直後の状態が「未適用」に見えてはならない）。
 * @param record - 対象集約の {@link DeliveryRecord}。
 * @returns 判定した {@link DeliveryStatus}。
 */
export function resolveDeliveryStatus(record: DeliveryRecord): DeliveryStatus {
  const { updatedAt, lastPublishedAt } = record;
  if (lastPublishedAt === null) {
    return { state: DeliveryState.Undelivered, updatedAt, lastPublishedAt: null };
  }
  const state = updatedAt > lastPublishedAt ? DeliveryState.Stale : DeliveryState.UpToDate;
  return { state, updatedAt, lastPublishedAt };
}
