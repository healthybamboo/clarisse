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
 * admin 全体の設定。
 * @property port HTTP サーバのポート。
 * @property mariadb MariaDB 接続設定。
 * @property cloudflare D1 publish 用の Cloudflare 設定。未設定（環境セットアップのみ）なら `null`。
 */
export interface AdminConfig {
  port: number;
  mariadb: MariaDbConfig;
  cloudflare: CloudflarePublishConfig | null;
}
