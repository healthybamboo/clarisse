// Workers Analytics Engine の SQL API から広告の実績を読む。
// 書いているのは reader（apps/web の adMetrics）で、admin はここから読むだけ。
import { inject, injectable } from "tsyringe";
import type { AdStats, AdStatsSource } from "../../application/ports/adStatsSource.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { AnalyticsConfig } from "../config/types.ts";

/** Analytics Engine の SQL API。 */
const SQL_ENDPOINT = "https://api.cloudflare.com/client/v4/accounts";

/** SQL API が返す 1 行。 */
interface StatsRow {
  slot: string;
  impressions: number;
  clicks: number;
}

/** SQL API の応答（既定の JSON 形式）。 */
interface SqlResponse {
  data?: StatsRow[];
}

/**
 * Analytics Engine から枠ごとの表示・クリック数を読むアダプタ。
 *
 * **`_sample_interval` を掛けて集計する。** 書き込みが多いと Cloudflare は間引いて保存するので、
 * 素の `count(*)` では実数より小さく出る。間引き幅を掛け戻すのが正しい数え方。
 *
 * 必要な権限は publish 用トークンと同じ **Account Analytics:Read**（ランキングで使うものと共用）。
 */
@injectable()
export class WaeAdStatsSource implements AdStatsSource {
  constructor(
    @inject(TOKENS.ANALYTICS_CONFIG) private readonly config: AnalyticsConfig,
    @inject(TOKENS.AD_DATASET) private readonly dataset: string,
  ) {}

  /**
   * 期間内の表示・クリック数を枠ごとに集める。
   * @param days - さかのぼる日数。
   * @returns 枠キー → 実績。実績が無ければ空の Map。
   * @throws {Error} SQL API の呼び出しに失敗した場合。
   */
  async sumBySlot(days: number): Promise<Map<string, AdStats>> {
    const window = Math.max(1, Math.trunc(days));
    const sql = `
      SELECT blob1 AS slot,
             SUM(_sample_interval * double1) AS impressions,
             SUM(_sample_interval * double2) AS clicks
      FROM ${this.dataset}
      WHERE timestamp > NOW() - INTERVAL '${window}' DAY
      GROUP BY slot
      FORMAT JSON
    `;
    const response = await fetch(`${SQL_ENDPOINT}/${this.config.accountId}/analytics_engine/sql`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.config.apiToken}` },
      body: sql,
    });
    if (!response.ok) {
      throw new Error(
        `Analytics Engine の呼び出しに失敗しました（HTTP ${response.status}）。` +
          "API トークンに Account Analytics:Read 権限があるか確認してください。",
      );
    }
    const body = (await response.json()) as SqlResponse;
    return new Map(
      (body.data ?? []).map((row) => [
        row.slot,
        {
          impressions: Math.round(Number(row.impressions)),
          clicks: Math.round(Number(row.clicks)),
        },
      ]),
    );
  }
}

/**
 * 計測が未設定の環境用の何もしない実装。
 *
 * 画面を落とさず「実績なし」として扱う（設定していないだけで例外にしない）。
 */
export class EmptyAdStatsSource implements AdStatsSource {
  /**
   * 常に空を返す。
   * @returns 空の Map。
   */
  async sumBySlot(): Promise<Map<string, AdStats>> {
    return new Map();
  }
}
