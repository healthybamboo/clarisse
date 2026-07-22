import type { Mapper } from "@clarisse/domain";
import type { InferSelectModel } from "drizzle-orm";
import { injectable } from "tsyringe";
import type { AiCredentialSummary } from "../../../application/ports/aiCredentialRepository.ts";
import { AiProvider } from "../../../application/usecases/aiSettings/aiProvider.ts";
import type { aiCredentials } from "../schema/index.ts";

/** `ai_credentials` の SELECT 行型（スキーマから派生）。 */
export type AiCredentialRow = InferSelectModel<typeof aiCredentials>;

/**
 * `ai_credentials` の行 → 画面表示用の要約（T = AiCredentialSummary）。
 *
 * **暗号文には触れない**（開封は Repository の仕事）。ここは行を表示用の形に写すだけで、
 * `usable` は呼び出し側が開封を試した結果を渡す。未知のプロバイダの行は `null` を返して無視させる。
 */
@injectable()
export class AiCredentialMapper implements Mapper<AiCredentialRow, AiCredentialSummary | null> {
  /**
   * 行を要約へ写す（`usable` は既定で `false`）。
   * @param row - `ai_credentials` の 1 行。
   * @returns 要約。`provider` が未知の値なら `null`。
   */
  map(row: AiCredentialRow): AiCredentialSummary | null {
    return this.mapWith(row, false);
  }

  /**
   * 開封可否を添えて行を要約へ写す。
   * @param row - `ai_credentials` の 1 行。
   * @param usable - 現在のマスタ鍵で開封できたなら `true`。
   * @returns 要約。`provider` が未知の値なら `null`。
   */
  mapWith(row: AiCredentialRow, usable: boolean): AiCredentialSummary | null {
    const provider = Object.values(AiProvider).find((value) => value === row.provider);
    if (!provider) return null;
    return {
      provider,
      hint: row.hint,
      updatedAt: row.updatedAt,
      usable,
    };
  }
}
