import type { Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { DeliveryRecord } from "../../../application/delivery/deliveryRecord.ts";

/**
 * 配信運用メタデータの SELECT 射影（`issues` / `opinion_maps` 共通）。
 *
 * どちらのテーブルも同じ 3 列（`id` / `updated_at` / `last_published_at`）を持つので、1 つの射影型と
 * 1 つのマッパーで両方を扱う。時刻は mysql2 の `dateStrings: true` により
 * `YYYY-MM-DD HH:mm:ss`（サーバのセッションタイムゾーン）で届く。
 * @property id - 対象行の ID。
 * @property updatedAt - `updated_at` の生値。
 * @property lastPublishedAt - `last_published_at` の生値。未配信なら `null`。
 */
export interface DeliveryRow {
  id: string;
  updatedAt: string;
  lastPublishedAt: string | null;
}

/**
 * 編集元(MariaDB) の配信メタ行 → application の {@link DeliveryRecord}（T = DeliveryRecord）。
 *
 * MariaDB の `DATETIME` 文字列を ISO 8601 UTC・秒精度に揃えて返す。**2 つの時刻を同じ形に揃える**
 * のがこのマッパーの役目で、揃っていれば呼び出し側は辞書順比較だけで前後を判定できる。
 * DB サーバのセッションタイムゾーンは UTC を前提にする（コンテナ既定）。
 */
@injectable()
export class DeliveryRecordMapper implements Mapper<DeliveryRow, DeliveryRecord> {
  /**
   * 配信メタ行を {@link DeliveryRecord} へ写す。
   * @param row - `issues` / `opinion_maps` の配信メタ射影（{@link DeliveryRow}）。
   * @returns 時刻を ISO 8601 UTC・秒精度へ揃えた {@link DeliveryRecord}。
   */
  map(row: DeliveryRow): DeliveryRecord {
    return {
      id: row.id,
      updatedAt: this.toIso(row.updatedAt),
      lastPublishedAt: row.lastPublishedAt === null ? null : this.toIso(row.lastPublishedAt),
    };
  }

  /**
   * MariaDB の `DATETIME` 文字列を ISO 8601 UTC・秒精度へ整える。
   * @param value - `YYYY-MM-DD HH:mm:ss`（小数秒が付くことがある）。
   * @returns `YYYY-MM-DDTHH:mm:ssZ` 形式の文字列。
   */
  private toIso(value: string): string {
    return `${value.slice(0, 19).replace(" ", "T")}Z`;
  }
}
