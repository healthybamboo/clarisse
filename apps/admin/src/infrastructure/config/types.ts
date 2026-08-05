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
 * remote publish は wrangler を使わず D1 の REST API（`/query`）を直接叩くので、データベースの
 * **UUID**（名前ではない）も要る。`env` は将来の使い分け・表示のために残す。
 * @property env publish 対象環境（`production` / `staging`）。
 * @property accountId Cloudflare アカウント ID（機密でない。Variables 由来）。
 * @property apiToken Cloudflare API トークン（機密。Secrets 由来）。
 * @property databaseId 反映先 D1 データベースの UUID（REST API に渡す。Variables 由来）。
 */
export interface CloudflarePublishConfig {
  env: "production" | "staging";
  accountId: string;
  apiToken: string;
  databaseId: string;
}

/**
 * Cloudflare Web Analytics（RUM）を読むための設定。
 *
 * 記事ランキングを実際の閲覧数に基づけるために使う。**アカウント ID と API トークンは publish
 * 設定と共有**する（同じアカウントの中の話なので 2 つ持たせない）。publish 用トークンに
 * `Account Analytics:Read` を足して使う。ここで追加で要るのはサイトタグだけ。
 * @property accountId Cloudflare アカウント ID（publish と共有）。
 * @property siteTag Web Analytics のサイトタグ（ダッシュボードで発行される識別子）。
 * @property apiToken API トークン（publish と共有。D1:Edit ＋ Account Analytics:Read）。
 */
export interface AnalyticsConfig {
  accountId: string;
  siteTag: string;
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
 * 通常は設定画面から登録して DB（暗号化）に持つ。ここは**フォールバック**で、DB に登録が無い
 * プロバイダだけ env の値を使う（ローカル開発と、DB へ入れる前の初回起動のため）。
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
 * DB に置く機密値を封緘するマスタ鍵。
 *
 * これ 1 つだけを env（k3s Secret）に置き、AI プロバイダの API キーは暗号文として DB に持つ。
 * 未設定なら画面からのキー登録はできない（平文で保存するくらいなら断る）。
 * @property masterKey 32 バイトのマスタ鍵。未設定なら `null`。
 */
export interface SecretConfig {
  masterKey: Buffer | null;
}

/**
 * 画像の公開ストレージ（Cloudflare R2）の接続設定。
 *
 * admin は Node なので Worker バインディングではなく S3 互換 API（SigV4）で put する。5 値が揃った
 * ときだけ入稿を有効化し、欠ければ画面に「未設定」と出す。`publicBaseUrl` は公開バケット/カスタム
 * ドメインの基底 URL で、reader はここ + キーで画像を読む。
 * @property accountId - Cloudflare アカウント ID（R2 の S3 エンドポイントに使う）。
 * @property bucket - バケット名。
 * @property accessKeyId - R2 アクセスキー ID。
 * @property secretAccessKey - R2 シークレットアクセスキー。
 * @property publicBaseUrl - 公開配信の基底 URL（末尾スラッシュ無し）。
 */
export interface R2Config {
  accountId: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
}

/**
 * reader（公開ページ）の所在。admin から「実際の公開ページ」を開くプレビュー導線に使う。
 *
 * 環境ごとに基底 URL が違う（staging＝`https://stg.clarisse.news` / 本番＝`https://clarisse.news`）
 * ので env で切り替える。未設定でも admin は起動でき、その場合はプレビュー導線を出さない。
 * @property baseUrl - reader の基底 URL（スキーム込み。末尾スラッシュは正規化して持つ）。
 */
export interface ReaderConfig {
  baseUrl: string;
}

/**
 * 定期生成のティッカー（k8s CronJob）が admin を叩くための共有シークレット。
 *
 * 起動口（`POST /internal/schedule/tick`）は誰でも叩けると困るので、この値をヘッダで検証する。
 * **未設定なら口は閉じる**（fail closed。設定を忘れた環境で定期生成が外から起こせないようにする）。
 * @property tickToken - ティッカーが提示する共有シークレット。未設定なら `null`。
 */
export interface ScheduleConfig {
  tickToken: string | null;
}

/**
 * 管理画面の Basic 認証設定。
 * @property credentials `"user:pass"` 形式の資格情報。未設定なら `null`（認証を課さない）。
 */
export interface BasicAuthConfig {
  credentials: string | null;
}

/**
 * admin 全体の設定。
 * @property port HTTP サーバのポート。
 * @property mariadb MariaDB 接続設定。
 * @property cloudflare D1 の REST API で remote publish するための Cloudflare 設定。未設定（ローカル
 *   wrangler publish）なら `null`。
 * @property d1 publish 先 D1 と wrangler 実行設定。
 * @property ai AI オーサリング支援の API キー（env フォールバック）。
 * @property secret DB に置く機密値のマスタ鍵。
 * @property reader reader（公開ページ）の所在。未設定なら `null`（プレビュー導線を出さない）。
 * @property schedule 定期生成のティッカーを受け付けるための共有シークレット。
 * @property analytics Web Analytics の読み取り設定。未設定なら `null`（ランキングを実閲覧数で作らない）。
 * @property basicAuth 管理画面の Basic 認証。未設定なら認証を課さない。
 * @property adDataset 広告計測（Analytics Engine）のデータセット名。reader 側と揃える。
 */
export interface AdminConfig {
  port: number;
  mariadb: MariaDbConfig;
  cloudflare: CloudflarePublishConfig | null;
  d1: D1PublishConfig;
  ai: AiConfig;
  secret: SecretConfig;
  r2: R2Config | null;
  reader: ReaderConfig | null;
  schedule: ScheduleConfig;
  analytics: AnalyticsConfig | null;
  basicAuth: BasicAuthConfig;
  adDataset: string;
}
