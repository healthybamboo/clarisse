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
 * AI によるオーサリング支援の API キー。
 *
 * プロバイダごとに鍵の有無で「使えるかどうか」が決まる。どのモデルを使うかは DB の設定
 * （`ai_settings`）が持ち、ここには置かない。鍵が 1 つも無ければ AI の導線ごと出さない。
 * @property anthropicApiKey Anthropic API キー。未設定なら `null`。
 * @property openAiApiKey OpenAI API キー。未設定なら `null`。
 * @property geminiApiKey Google Gemini API キー。未設定なら `null`。
 */
export interface AiConfig {
  anthropicApiKey: string | null;
  openAiApiKey: string | null;
  geminiApiKey: string | null;
}

/**
 * admin 全体の設定。
 * @property port HTTP サーバのポート。
 * @property mariadb MariaDB 接続設定。
 * @property cloudflare D1 publish 用の Cloudflare 設定。未設定（ローカル publish）なら `null`。
 * @property d1 publish 先 D1 と wrangler 実行設定。
 * @property ai AI オーサリング支援の API キー（プロバイダごと）。
 */
export interface AdminConfig {
  port: number;
  mariadb: MariaDbConfig;
  cloudflare: CloudflarePublishConfig | null;
  d1: D1PublishConfig;
  ai: AiConfig;
}
