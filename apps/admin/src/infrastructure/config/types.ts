// 設定の「型」だけを定義する。値の読み込み（zod 検証）は loadConfig.ts。

/**
 * MariaDB 接続設定。
 * @property host ホスト。
 * @property port ポート。
 * @property user ユーザー。
 * @property password パスワード。
 * @property database データベース名。
 */
export interface MariaDbConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

/**
 * D1 配信（publish）先を wrangler で操作するための Cloudflare 認証・対象設定。
 *
 * 値は environment スコープの vars/secrets（k3s の env）から解決し、prod/staging を分離する。
 * publisher（ドメイン配信）の実装は別スコープのため、本設定は「解決できる」だけで未消費でよい。
 * @property env publish 対象環境。wrangler の `--env` に渡す（`production` / `staging`）。
 * @property accountId Cloudflare アカウント ID（機密でない。Variables 由来）。
 * @property apiToken Cloudflare API トークン（機密。Secrets 由来）。
 */
export interface CloudflarePublishConfig {
  env: "production" | "staging";
  accountId: string;
  apiToken: string;
}

/**
 * publish 先 D1 と wrangler 実行の設定。
 * @property databaseName wrangler の D1 データベース名（`wrangler.toml` の `database_name`）。
 * @property wranglerCwd wrangler を実行するディレクトリ（`wrangler.toml`/`.wrangler/state` の場所）。未設定なら `null`。
 */
export interface D1PublishConfig {
  databaseName: string;
  wranglerCwd: string | null;
}

/**
 * AI によるオーサリング支援（Claude API）の設定。
 *
 * 鍵が無い環境でも admin は起動できる必要があるため、未設定なら {@link AdminConfig.anthropic} は
 * `null`（AI の導線を出さない）。
 * @property apiKey Anthropic API キー（機密。Secrets 由来）。
 * @property model 使用するモデル ID。
 */
export interface AnthropicConfig {
  apiKey: string;
  model: string;
}

/**
 * admin 全体の設定。
 * @property port HTTP サーバのポート。
 * @property mariadb MariaDB 接続設定。
 * @property cloudflare D1 publish 用の Cloudflare 設定。未設定（ローカル publish）なら `null`。
 * @property d1 publish 先 D1 と wrangler 実行設定。
 * @property anthropic AI オーサリング支援の設定。未設定なら `null`。
 */
export interface AdminConfig {
  port: number;
  mariadb: MariaDbConfig;
  cloudflare: CloudflarePublishConfig | null;
  d1: D1PublishConfig;
  anthropic: AnthropicConfig | null;
}
