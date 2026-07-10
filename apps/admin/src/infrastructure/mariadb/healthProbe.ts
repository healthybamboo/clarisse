// HealthProbe は運用系（アグリゲート契約ではない）ので、I/F と impl を infra に co-locate する。
import { sql } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";

/**
 * 依存サービスの死活確認ポート。実装は同居の {@link MariaDbHealthProbe}。DI トークンは `TOKENS.HEALTH_PROBE`。
 */
export interface HealthProbe {
  /**
   * 編集元（DB）へ到達できるかを確認する。
   * @returns 到達可能なら `true`。到達不能時は例外を投げてよい。
   */
  database(): Promise<boolean>;
}

/**
 * MariaDB の死活確認（{@link HealthProbe} 実装）。
 */
@injectable()
export class MariaDbHealthProbe implements HealthProbe {
  constructor(@inject(TOKENS.MARIA_DB) private readonly db: MariaDb) {}

  /**
   * MariaDB へ `SELECT 1` を投げて到達を確認する。
   * @returns 到達できたら `true`。
   */
  async database(): Promise<boolean> {
    await this.db.execute(sql`SELECT 1`);
    return true;
  }
}
