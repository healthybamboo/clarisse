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
 * admin 全体の設定。
 * 本 PR は環境セットアップにスコープを絞るため、D1 publish 等ドメイン配信の設定はまだ持たない。
 * @property port HTTP サーバのポート。
 * @property mariadb MariaDB 接続設定。
 */
export interface AdminConfig {
  port: number;
  mariadb: MariaDbConfig;
}
