import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type {
  AiCredentialRepository,
  AiCredentialSummary,
} from "../../application/ports/aiCredentialRepository.ts";
import type { AiProvider } from "../../application/usecases/aiSettings/aiProvider.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { SecretBox } from "../crypto/secretBox.ts";
import type { MariaDb } from "./db.ts";
import type { AiCredentialMapper, AiCredentialRow } from "./mapper/aiCredential.mapper.ts";
import { aiCredentials } from "./schema/index.ts";

/** マスク表示に使う末尾の文字数。 */
const HINT_LENGTH = 4;

/**
 * API キー保管の MariaDB 実装（{@link AiCredentialRepository}）。
 *
 * 値は {@link SecretBox} で封緘してから書き、読むときに開封する。**平文は DB に入らない。**
 * マスタ鍵が未設定なら保存を拒否し（平文で保存するくらいなら断る）、読み取りは `null` を返す。
 */
@injectable()
export class MariaDbAiCredentialRepository implements AiCredentialRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.AI_CREDENTIAL_MAPPER) private readonly toSummary: AiCredentialMapper,
    @inject(TOKENS.SECRET_BOX) private readonly box: SecretBox | null,
  ) {}

  /**
   * 画面からのキー登録が可能か（マスタ鍵が設定されているか）を返す。
   * @returns 登録できるなら `true`。
   */
  canStore(): boolean {
    return this.box !== null;
  }

  /**
   * 登録済みキーの要約を返す（平文は返さない）。
   *
   * 開封を試して `usable` を立てる（マスタ鍵を入れ替えた行を画面で気づけるようにする）。
   * @returns 要約の配列。1 件も無ければ空配列。
   */
  async listSummaries(): Promise<AiCredentialSummary[]> {
    const rows = await this.db.select().from(aiCredentials);
    return rows
      .map((row) => this.toSummary.mapWith(row, this.canOpen(row)))
      .filter((summary): summary is AiCredentialSummary => summary !== null);
  }

  /**
   * プロバイダの API キー（平文）を取り出す。
   * @param provider - 対象のプロバイダ。
   * @returns 平文のキー。未登録・マスタ鍵が無い・開封できない場合は `null`。
   */
  async findApiKey(provider: AiProvider): Promise<string | null> {
    if (!this.box) return null;
    const [row] = await this.db
      .select()
      .from(aiCredentials)
      .where(eq(aiCredentials.provider, provider));
    if (!row) return null;
    try {
      return this.box.open(row.secret);
    } catch {
      // マスタ鍵を入れ替えた・行が壊れている。使えないものは使えないとして扱う
      //（画面には listSummaries の usable=false で出る）。
      return null;
    }
  }

  /**
   * API キーを封緘して登録する（既存があれば置き換え）。
   * @param provider - 対象のプロバイダ。
   * @param apiKey - 保存する平文のキー。
   * @throws {Error} マスタ鍵が未設定の場合。
   */
  async save(provider: AiProvider, apiKey: string): Promise<void> {
    if (!this.box) {
      throw new Error(
        "CLARISSE_SECRET_KEY が設定されていないため、API キーを保存できません（平文では保存しません）。",
      );
    }
    // updated_at は DB 側（DEFAULT/ON UPDATE CURRENT_TIMESTAMP）に任せる。
    const row = { provider, secret: this.box.seal(apiKey), hint: apiKey.slice(-HINT_LENGTH) };
    await this.db
      .insert(aiCredentials)
      .values(row)
      .onDuplicateKeyUpdate({ set: { secret: row.secret, hint: row.hint } });
  }

  /**
   * 登録済みキーを削除する。
   * @param provider - 対象のプロバイダ。
   */
  async delete(provider: AiProvider): Promise<void> {
    await this.db.delete(aiCredentials).where(eq(aiCredentials.provider, provider));
  }

  /**
   * 行が現在のマスタ鍵で開封できるかを試す。
   * @param row - 判定する行。
   * @returns 開封できれば `true`。
   */
  private canOpen(row: AiCredentialRow): boolean {
    if (!this.box) return false;
    try {
      this.box.open(row.secret);
      return true;
    } catch {
      return false;
    }
  }
}
