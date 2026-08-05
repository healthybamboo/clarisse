import type { D1HttpPublisher } from "@clarisse/db/node";
import { inject, injectable } from "tsyringe";
import type { AdClickSource } from "../../application/ports/adClickSource.ts";
import { TOKENS } from "../../di/tokens.ts";

/** D1 が返すクリック集計の行。 */
interface ClickRow {
  slot_id: string;
  clicks: number;
}

/**
 * D1 の REST API から直販広告のクリック実績を読む（{@link AdClickSource}）。
 *
 * **クリックを書いているのは reader**（`m_ad_click`）で、publish で再生成できないデータなので
 * 編集元(MariaDB) には存在しない。admin が D1 を読むのはこの経路だけ。
 *
 * remote publish が設定されていない環境（ローカル wrangler publish）では登録しない
 * ——その場合は {@link EmptyAdClickSource} が 0 件を返す。
 */
@injectable()
export class D1AdClickSource implements AdClickSource {
  constructor(@inject(TOKENS.D1_HTTP_PUBLISHER) private readonly d1: D1HttpPublisher) {}

  /**
   * 期間内のクリック数を枠ごとに合計する。
   * @param sinceDay - 集計開始日（`YYYY-MM-DD`）。
   * @returns 枠キー → クリック数。
   * @throws {Error} D1 の読み取りに失敗した場合。
   */
  async sumBySlot(sinceDay: string): Promise<Map<string, number>> {
    // 日付は `YYYY-MM-DD` に正規化してから埋める（呼び出し側の値をそのまま SQL に入れない）。
    const day = sinceDay.slice(0, 10).replace(/[^0-9-]/g, "");
    const rows = await this.d1.query<ClickRow>(
      `SELECT slot_id, SUM(clicks) AS clicks FROM m_ad_click WHERE day >= '${day}' GROUP BY slot_id`,
    );
    return new Map(rows.map((row) => [row.slot_id, Number(row.clicks)]));
  }
}

/**
 * クリック実績を読めない環境用の何もしない実装。
 *
 * ローカル（wrangler publish）では D1 の REST API を使わないので、読み取り経路が無い。
 * 画面を落とさず「0 クリック」として扱う。
 */
export class EmptyAdClickSource implements AdClickSource {
  /**
   * 常に空を返す。
   * @returns 空の Map。
   */
  async sumBySlot(): Promise<Map<string, number>> {
    return new Map();
  }
}
