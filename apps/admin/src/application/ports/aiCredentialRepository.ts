// AI プロバイダの API キーの保管ポート。値は infrastructure 側で暗号化して DB に置く。
// application は「登録されているか」「使える平文が取り出せるか」だけを知り、暗号の詳細は知らない。
import type { AiProvider } from "../usecases/aiSettings/aiProvider.ts";

/**
 * 登録済みキーの要約（**平文は含まない**）。設定画面の表示に使う。
 * @property provider - 対象のプロバイダ。
 * @property hint - 末尾数文字だけのマスク表示用の断片。
 * @property updatedAt - 最後に登録・更新した時刻（編集元 DB の `YYYY-MM-DD HH:mm:ss`・UTC）。
 * @property usable - 現在のマスタ鍵で開封できるなら `true`。鍵を入れ替えた後は `false` になる。
 */
export interface AiCredentialSummary {
  provider: AiProvider;
  hint: string;
  updatedAt: string;
  usable: boolean;
}

/**
 * API キーを保管する契約。
 */
export interface AiCredentialRepository {
  /**
   * 画面からのキー登録が可能か（マスタ鍵が設定されているか）を返す。
   * @returns 登録できるなら `true`。
   */
  canStore(): boolean;

  /**
   * 登録済みキーの要約を返す（平文は返さない）。
   * @returns 要約の配列。1 件も無ければ空配列。
   */
  listSummaries(): Promise<AiCredentialSummary[]>;

  /**
   * プロバイダの API キー（平文）を取り出す。
   * @param provider - 対象のプロバイダ。
   * @returns 平文のキー。未登録・マスタ鍵が無い・開封できない場合は `null`。
   */
  findApiKey(provider: AiProvider): Promise<string | null>;

  /**
   * API キーを登録する（既存があれば置き換え）。
   * @param provider - 対象のプロバイダ。
   * @param apiKey - 保存する平文のキー。
   * @throws {Error} マスタ鍵が未設定で暗号化できない場合（平文では保存しない）。
   */
  save(provider: AiProvider, apiKey: string): Promise<void>;

  /**
   * 登録済みキーを削除する。
   * @param provider - 対象のプロバイダ。
   */
  delete(provider: AiProvider): Promise<void>;
}
