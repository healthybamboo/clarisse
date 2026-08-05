// Node 専用: 編集元 → D1 の反映を Cloudflare D1 の REST API（/query）で行う。
// wrangler バイナリや wrangler.toml に依存せず、HTTP だけで remote の D1 に反映できる。
// web(Workers) からは import しない（書き込み経路＝admin 専用）。
import { renderInlineScript, type SqlStatement } from "../publish";

/** Cloudflare D1 の REST API のベース URL。 */
const CLOUDFLARE_API_BASE = "https://api.cloudflare.com/client/v4";

/**
 * D1 REST API の接続情報。
 * @property accountId - Cloudflare のアカウント ID。
 * @property databaseId - 反映先 D1 データベースの UUID（名前ではない）。
 * @property apiToken - D1:Edit 権限を持つ API トークン。
 */
export interface D1HttpConfig {
  accountId: string;
  databaseId: string;
  apiToken: string;
}

/** D1 `/query` のエラー 1 件（`success:false` のときに返る）。 */
interface D1ApiError {
  code: number;
  message: string;
}

/** D1 `/query` のレスポンス（必要な項目だけ）。 */
interface D1QueryResponse {
  success: boolean;
  errors: D1ApiError[];
  result?: { results?: unknown[] }[];
}

/**
 * SQL 文の列を Cloudflare D1 の REST API（`/query`）で一括反映する（Node 専用）。
 *
 * {@link renderInlineScript} でセミコロン区切りの 1 スクリプトへ描画し、`{ sql }` として POST する。
 * D1 は「セミコロンで繋いだ複数文をバッチとして実行」するので、依存順に並んだ文がその順で流れる。
 * admin の配信アダプタ（remote モード）はここへ委譲する。
 */
export class D1HttpPublisher {
  /**
   * D1 REST API の接続情報を受け取る。
   * @param config - 反映先と認証（{@link D1HttpConfig}）。
   */
  constructor(private readonly config: D1HttpConfig) {}

  /**
   * SQL 文の列を D1 に反映する（依存順に並んでいる前提）。
   * @param statements - 反映する {@link SqlStatement} の列。空なら何もしない。
   * @throws {Error} HTTP が失敗した、または D1 が `success:false` を返した場合。
   */
  async apply(statements: readonly SqlStatement[]): Promise<void> {
    if (statements.length === 0) {
      return;
    }
    const sql = renderInlineScript(statements);
    const url = `${CLOUDFLARE_API_BASE}/accounts/${this.config.accountId}/d1/database/${this.config.databaseId}/query`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ sql }),
    });
    const body = (await response.json().catch(() => null)) as D1QueryResponse | null;
    if (!response.ok || !body?.success) {
      throw new Error(`D1 publish failed (HTTP ${response.status}): ${this.describe(body)}`);
    }
  }

  /**
   * SELECT を実行して行を読む（Node 専用）。
   *
   * publish（書き込み）と同じ `/query` を使う。**admin が D1 を読むのはここだけ**——reader が
   * 書いた計測（`m_ad_click`）を取りに行く経路で、publish で再生成できないデータなので
   * MariaDB 側には無い。
   * @param sql - 実行する SELECT 文（パラメータは埋め込み済みであること）。
   * @returns 行の配列。1 行も無ければ空配列。
   * @throws {Error} HTTP が失敗した、または D1 が `success:false` を返した場合。
   */
  async query<T>(sql: string): Promise<T[]> {
    const url = `${CLOUDFLARE_API_BASE}/accounts/${this.config.accountId}/d1/database/${this.config.databaseId}/query`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ sql }),
    });
    const body = (await response.json().catch(() => null)) as D1QueryResponse | null;
    if (!response.ok || !body?.success) {
      throw new Error(`D1 query failed (HTTP ${response.status}): ${this.describe(body)}`);
    }
    return (body.result?.[0]?.results ?? []) as T[];
  }

  /**
   * D1 のエラー本文を 1 行のメッセージへ畳む。
   * @param body - `/query` のレスポンス（解析できなければ `null`）。
   * @returns 表示用のエラー文字列。
   */
  private describe(body: D1QueryResponse | null): string {
    if (!body?.errors?.length) {
      return "unknown error (no error body)";
    }
    return body.errors.map((e) => `[${e.code}] ${e.message}`).join("; ");
  }
}
