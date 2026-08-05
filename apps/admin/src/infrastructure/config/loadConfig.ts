// 環境変数は「外から来て型が保証できない」境界なので zod で検証してから値を組み立てる。
import { z } from "zod";
import { SECRET_KEY_BYTES } from "../crypto/secretBox.ts";
import type { AdminConfig, AnalyticsConfig } from "./types.ts";

/**
 * 管理画面の Basic 認証の既定値（`"user:pass"`）。
 *
 * **秘密ではない。** リポジトリ（と README）に書いてある共有の合言葉で、admin を LAN 内にしか
 * 出していない前提で「ネットワークに入られたときに素通しさせない」ためだけに置く。名前は
 * 『華氏 451 度』から——Montag は本を焼く消防士、`burning bright` は第 3 部の題（ブレイクの詩から）。
 * Clarisse 自身も同じ作品の登場人物。
 *
 * 環境ごとに変えたければ `BASIC_AUTH` で上書きする。
 */
export const DEFAULT_ADMIN_BASIC_AUTH = "montag:burning-bright-451";

const EnvSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(8787),
    MARIADB_HOST: z.string().default("127.0.0.1"),
    MARIADB_PORT: z.coerce.number().int().positive().default(3307),
    MARIADB_USER: z.string().default("clarisse"),
    MARIADB_PASSWORD: z.string().default("clarisse"),
    MARIADB_DATABASE: z.string().default("clarisse_admin"),
    // D1 publish 用の Cloudflare 認証・対象は environment スコープの vars/secrets から解決する。
    // 3 つは all-or-none（一部だけ設定 ＝ 誤設定として起動時に落とす）。
    CLARISSE_PUBLISH_ENV: z.enum(["production", "staging"]).optional(),
    CLOUDFLARE_ACCOUNT_ID: z.string().min(1).optional(),
    CLOUDFLARE_API_TOKEN: z.string().min(1).optional(),
    // remote publish は D1 の REST API を叩くので、データベースの UUID も要る（名前ではない）。
    CLOUDFLARE_D1_DATABASE_ID: z.string().min(1).optional(),
    // publish 先 D1（wrangler）。ローカルは web の wrangler.toml/.wrangler/state を使うため cwd を渡す。
    CLARISSE_D1_DATABASE: z.string().default("clarisse"),
    CLARISSE_WRANGLER_CWD: z.string().optional(),
    // AI オーサリング支援。鍵が無い環境でも起動できるよう全て任意。どのモデルを使うかは
    // 設定画面（DB）が持つので env には置かない。
    ANTHROPIC_API_KEY: z.string().min(1).optional(),
    OPENAI_API_KEY: z.string().min(1).optional(),
    GEMINI_API_KEY: z.string().min(1).optional(),
    // 画像の公開ストレージ（R2）。5 つ揃ったときだけ入稿を有効化（all-or-none）。
    R2_ACCOUNT_ID: z.string().min(1).optional(),
    R2_BUCKET: z.string().min(1).optional(),
    R2_ACCESS_KEY_ID: z.string().min(1).optional(),
    R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    R2_PUBLIC_BASE_URL: z.string().url().optional(),
    // reader（公開ページ）の基底 URL。staging admin は staging reader、本番 admin は本番 reader を指す。
    // 未設定でも起動でき、その場合はプレビュー導線を出さない（リンク切れを見せない）。
    READER_BASE_URL: z.string().url().optional(),
    // 定期生成のティッカー（k8s CronJob）が admin を叩くときの共有シークレット。未設定なら
    // 起動口は閉じる（fail closed）＝管理画面の設定は保存できるが、外から起こせない。
    CLARISSE_SCHEDULE_TOKEN: z.string().min(1).optional(),
    // 管理画面の Basic 認証（"user:pass"）。**未設定なら既定値を使う**（＝常に掛かる）。
    // 既定値はリポジトリに書いてある共有の合言葉で、秘密ではない。admin は LAN 内
    // （admin.clarisse.local）にしか出しておらず、ここは「ネットワークに入られたときに素通しさせない」
    // ための一枚であって、認証の強度を当てにする場所ではない。強くしたい環境は env で上書きする。
    // 空文字を明示すると認証を外せる（ローカルで邪魔なときの逃げ道）。
    BASIC_AUTH: z.string().default(DEFAULT_ADMIN_BASIC_AUTH),
    // Cloudflare Web Analytics（RUM）の読み取り。記事ランキングを実閲覧数に基づけるために使う。
    // アカウント ID と API トークンは publish 設定と共有する（**同じトークンに D1:Edit と
    // Account Analytics:Read の両方を持たせる**）。ここで追加で要るのはサイトタグだけ。
    CF_WEB_ANALYTICS_SITE_TAG: z.string().min(1).optional(),
    // 広告計測（Workers Analytics Engine）のデータセット名。reader の wrangler.toml と揃える。
    CF_AD_DATASET: z.string().min(1).default("clarisse_ads"),
    // DB に置く機密値のマスタ鍵（base64 の 32 バイト）。`openssl rand -base64 32` で作る。
    // 長さが違えば誤設定として起動時に落とす（黙って平文保存や復号失敗にしない）。
    CLARISSE_SECRET_KEY: z
      .string()
      .optional()
      .refine(
        (value) => value === undefined || Buffer.from(value, "base64").length === SECRET_KEY_BYTES,
        `CLARISSE_SECRET_KEY must be ${SECRET_KEY_BYTES} bytes, base64-encoded (openssl rand -base64 ${SECRET_KEY_BYTES})`,
      ),
  })
  .superRefine((env, ctx) => {
    const present = [
      env.CLARISSE_PUBLISH_ENV,
      env.CLOUDFLARE_ACCOUNT_ID,
      env.CLOUDFLARE_API_TOKEN,
      env.CLOUDFLARE_D1_DATABASE_ID,
    ].filter(Boolean).length;
    const r2Present = [
      env.R2_ACCOUNT_ID,
      env.R2_BUCKET,
      env.R2_ACCESS_KEY_ID,
      env.R2_SECRET_ACCESS_KEY,
      env.R2_PUBLIC_BASE_URL,
    ].filter(Boolean).length;
    if (r2Present !== 0 && r2Present !== 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "R2_ACCOUNT_ID / R2_BUCKET / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_PUBLIC_BASE_URL must be set together (all or none).",
      });
    }
    if (present !== 0 && present !== 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "CLARISSE_PUBLISH_ENV / CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_DATABASE_ID must be set together (all or none).",
      });
    }
  });

/**
 * process.env を検証して admin 設定へ組み立てる。
 *
 * Cloudflare publish 設定（`CLARISSE_PUBLISH_ENV` / `CLOUDFLARE_ACCOUNT_ID` /
 * `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_D1_DATABASE_ID`）は 4 つ揃っていれば remote publish
 * （D1 REST API）を有効にし、1 つも無ければ `cloudflare: null`（ローカル wrangler publish）。
 * 一部だけの設定は誤設定として `ZodError` で落とす。
 *
 * `READER_BASE_URL`（reader の基底 URL）は任意。設定が無ければ `reader: null` になり、admin は
 * 公開ページへのプレビュー導線を出さない。
 * @returns 解決済みの {@link AdminConfig}。
 * @throws {z.ZodError} 環境変数が不正・publish 設定が部分的な場合（起動時に落とす）。
 */
export function loadConfig(): AdminConfig {
  const env = EnvSchema.parse(process.env);
  return {
    port: env.PORT,
    mariadb: {
      host: env.MARIADB_HOST,
      port: env.MARIADB_PORT,
      user: env.MARIADB_USER,
      password: env.MARIADB_PASSWORD,
      database: env.MARIADB_DATABASE,
    },
    cloudflare:
      env.CLARISSE_PUBLISH_ENV &&
      env.CLOUDFLARE_ACCOUNT_ID &&
      env.CLOUDFLARE_API_TOKEN &&
      env.CLOUDFLARE_D1_DATABASE_ID
        ? {
            env: env.CLARISSE_PUBLISH_ENV,
            accountId: env.CLOUDFLARE_ACCOUNT_ID,
            apiToken: env.CLOUDFLARE_API_TOKEN,
            databaseId: env.CLOUDFLARE_D1_DATABASE_ID,
          }
        : null,
    d1: {
      databaseName: env.CLARISSE_D1_DATABASE,
      wranglerCwd: env.CLARISSE_WRANGLER_CWD ?? null,
    },
    ai: {
      anthropicApiKey: env.ANTHROPIC_API_KEY ?? null,
      openAiApiKey: env.OPENAI_API_KEY ?? null,
      geminiApiKey: env.GEMINI_API_KEY ?? null,
    },
    secret: {
      masterKey: env.CLARISSE_SECRET_KEY ? Buffer.from(env.CLARISSE_SECRET_KEY, "base64") : null,
    },
    r2:
      env.R2_ACCOUNT_ID &&
      env.R2_BUCKET &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_PUBLIC_BASE_URL
        ? {
            accountId: env.R2_ACCOUNT_ID,
            bucket: env.R2_BUCKET,
            accessKeyId: env.R2_ACCESS_KEY_ID,
            secretAccessKey: env.R2_SECRET_ACCESS_KEY,
            publicBaseUrl: env.R2_PUBLIC_BASE_URL.replace(/\/+$/, ""),
          }
        : null,
    reader: env.READER_BASE_URL ? { baseUrl: env.READER_BASE_URL } : null,
    schedule: { tickToken: env.CLARISSE_SCHEDULE_TOKEN ?? null },
    basicAuth: { credentials: env.BASIC_AUTH === "" ? null : env.BASIC_AUTH },
    // 3 つ揃ったときだけ有効。揃わないのは誤設定ではなく「まだ計測を繋いでいない」状態なので、
    // publish 設定のように all-or-none で落とさず、単に無効（＝ランキングを更新しない）にする。
    adDataset: env.CF_AD_DATASET,
    analytics: buildAnalytics(
      env.CLOUDFLARE_ACCOUNT_ID,
      env.CF_WEB_ANALYTICS_SITE_TAG,
      env.CLOUDFLARE_API_TOKEN,
    ),
  };
}

/**
 * Web Analytics の読み取り設定を組み立てる。
 *
 * 3 つ揃ったときだけ有効にする。1 つでも欠けていれば `null`（＝ランキングを実閲覧数で更新しない）。
 * publish 設定と違って all-or-none で起動を止めないのは、**計測を繋いでいない状態が正常**だから
 * （繋ぐ前から admin が起動しないと困る）。
 * @param accountId - Cloudflare アカウント ID（publish 設定と共有）。
 * @param siteTag - Web Analytics のサイトタグ。
 * @param apiToken - publish と共有の API トークン（**Account Analytics:Read も持たせる**）。
 * @returns 揃っていれば {@link AnalyticsConfig}。欠けていれば `null`。
 */
function buildAnalytics(
  accountId: string | undefined,
  siteTag: string | undefined,
  apiToken: string | undefined,
): AnalyticsConfig | null {
  if (!accountId || !siteTag || !apiToken) return null;
  return { accountId, siteTag, apiToken };
}
