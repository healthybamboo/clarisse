import { injectable } from "tsyringe";
import type { Clock } from "../../application/ports/clock.ts";

/**
 * OS の時計を使う {@link Clock} 実装。
 *
 * `new Date()` を呼ぶ唯一の場所にして、ユースケース側を決定的に保つ（テストでは fake を挿す）。
 */
@injectable()
export class SystemClock implements Clock {
  /**
   * いまの時刻を返す。
   * @returns 現在時刻（ISO 8601 UTC）。
   */
  nowIso(): string {
    return new Date().toISOString();
  }
}
