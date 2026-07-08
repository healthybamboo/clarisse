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
 * D1 publish の送出設定。
 * @property target 送出先（local=共有ローカル D1 / remote=本番・ステージング D1）。
 * @property wranglerEnv remote 時の wrangler 環境名。
 * @property database 対象 D1 のデータベース名。
 * @property adminDir admin パッケージ（自前 wrangler.toml）の絶対パス。remote 時の cwd。
 * @property webDir reader(apps/web) の絶対パス。local 時の共有 D1 state のため cwd。
 */
export interface D1Config {
  target: "local" | "remote";
  wranglerEnv: string;
  database: string;
  adminDir: string;
  webDir: string;
}

/**
 * admin 全体の設定。
 * @property port HTTP サーバのポート。
 * @property readerUrl reader のリンク先 URL。
 * @property mariadb MariaDB 接続設定。
 * @property d1 D1 送出設定。
 */
export interface AdminConfig {
  port: number;
  readerUrl: string;
  mariadb: MariaDbConfig;
  d1: D1Config;
}
