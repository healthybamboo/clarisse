import { randomUUID } from "node:crypto";
import { injectable } from "tsyringe";
import type { IdGenerator } from "../application/ports/idGenerator.ts";

/**
 * UUID v4 で ID を発番する {@link IdGenerator} 実装。
 *
 * 非決定な採番をここへ閉じ込め、ユースケースはポート越しに使う（テストでは決定的な fake を挿す）。
 */
@injectable()
export class UuidIdGenerator implements IdGenerator {
  /**
   * 新しい UUID を 1 つ返す。
   * @returns UUID v4 文字列。
   */
  next(): string {
    return randomUUID();
  }
}
