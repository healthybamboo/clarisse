// Cloudflare R2 のバケットを REST API で確保し、公開 Development URL（r2.dev）を有効化する。
// D1 の cf:init と同じく **production / staging を分けて両方**用意する（冪等）。最後に各環境の
// R2_PUBLIC_BASE_URL と、GitHub Environment へ流し込む gh コマンドを出力する。
//
// これで自動化できるのは「バケット作成 ＋ 公開 URL 取得」まで。**S3 アクセスキー
// （R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY）は Cloudflare 側で 1 度だけ表示される機密**なので、
// R2 → Manage R2 API Tokens → Create（Object Read & Write）で手動発行する（本スクリプトでは作らない）。
//
// 必要な env:
//   CLOUDFLARE_API_TOKEN  … Workers R2 Storage:Edit を持つトークン（機密）
//   CLOUDFLARE_ACCOUNT_ID … 対象アカウント ID
// 実行:
//   CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node infra/cloudflare/r2-init.mjs
//   （= pnpm cf:r2-init）
//
// 作るもの:
//   - R2 バケット: clarisse-images(production) / clarisse-images-stg(staging)

const API = "https://api.cloudflare.com/client/v4";

// production=本番バケット、staging=ステージングバケット（D1 の clarisse / clarisse-stg と対称）。
const BUCKETS = [
  { name: "clarisse-images", ghEnv: "production" },
  { name: "clarisse-images-stg", ghEnv: "staging" },
];

/**
 * 必須 env を読む。無ければ即座に失敗させる。
 * @param {string} name - env 名。
 * @returns {string} 値。
 */
function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`ERROR: ${name} is required (set it in the environment before running).`);
    process.exit(1);
  }
  return value;
}

const ACCOUNT_ID = requireEnv("CLOUDFLARE_ACCOUNT_ID");
const API_TOKEN = requireEnv("CLOUDFLARE_API_TOKEN");

/**
 * Cloudflare API を叩く薄いラッパ。success=false は例外にする（許容コードは除く）。
 * @param {string} path - `/accounts/...` 形式のパス。
 * @param {{ method?: string, body?: unknown, allowErrorCodes?: number[] }} [opts] - オプション。
 * @returns {Promise<{ result: unknown, errorCodes: number[] }>} 結果と Cloudflare のエラーコード列。
 */
async function cf(path, { method = "GET", body, allowErrorCodes = [] } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${API_TOKEN}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json();
  const errorCodes = Array.isArray(json.errors) ? json.errors.map((e) => e.code) : [];
  if ((!res.ok || json.success === false) && !errorCodes.some((c) => allowErrorCodes.includes(c))) {
    throw new Error(
      `Cloudflare API ${method} ${path} failed (${res.status}): ${JSON.stringify(json.errors ?? json)}`,
    );
  }
  return { result: json.result, errorCodes };
}

/**
 * バケットを確保する（既にあれば作らない・冪等）。
 * @param {string} bucket - バケット名。
 * @returns {Promise<void>}
 */
async function ensureBucket(bucket) {
  // 10004 = "The bucket you tried to create already exists"（重複作成は許容して冪等にする）。
  const { errorCodes } = await cf(`/accounts/${ACCOUNT_ID}/r2/buckets`, {
    method: "POST",
    body: { name: bucket },
    allowErrorCodes: [10004],
  });
  console.log(
    errorCodes.includes(10004)
      ? `R2 bucket '${bucket}': already exists`
      : `R2 bucket '${bucket}': created`,
  );
}

/**
 * 公開 Development URL（r2.dev）を有効化し、公開 URL を返す。
 * @param {string} bucket - バケット名。
 * @returns {Promise<string>} `https://pub-....r2.dev` 形式の公開 URL。
 */
async function ensurePublicUrl(bucket) {
  const { result } = await cf(
    `/accounts/${ACCOUNT_ID}/r2/buckets/${encodeURIComponent(bucket)}/domains/managed`,
    { method: "PUT", body: { enabled: true } },
  );
  const domain = result?.domain;
  if (!domain) {
    throw new Error(
      `managed domain not returned for bucket '${bucket}': ${JSON.stringify(result)}`,
    );
  }
  console.log(`R2 bucket '${bucket}': public dev URL enabled`);
  return `https://${domain}`;
}

async function main() {
  const resolved = [];
  for (const b of BUCKETS) {
    await ensureBucket(b.name);
    const publicBaseUrl = await ensurePublicUrl(b.name);
    resolved.push({ ...b, publicBaseUrl });
  }

  console.log("\n--- R2 の設定値（環境ごと） ---");
  console.log(`R2_ACCOUNT_ID  ${ACCOUNT_ID}  （両環境で共通・CLOUDFLARE_ACCOUNT_ID を流用）`);
  for (const r of resolved) {
    console.log(`\n[${r.ghEnv}]`);
    console.log(`  R2_BUCKET           ${r.name}`);
    console.log(`  R2_PUBLIC_BASE_URL  ${r.publicBaseUrl}`);
  }

  console.log("\n--- 残りは手動: S3 アクセスキーの発行（機密。1 度だけ表示される） ---");
  console.log("Cloudflare → R2 → Manage R2 API Tokens → Create API token（Object Read & Write）");
  console.log(
    "→ Access Key ID / Secret Access Key を控える（prod / staging で分けたいなら 2 つ作る）",
  );

  console.log("\n--- GitHub Environment へ流し込む ---");
  for (const r of resolved) {
    console.log(`# ${r.ghEnv}`);
    console.log(`gh variable set R2_BUCKET --env ${r.ghEnv} --body "${r.name}"`);
    console.log(`gh variable set R2_PUBLIC_BASE_URL --env ${r.ghEnv} --body "${r.publicBaseUrl}"`);
    console.log(
      `gh secret set R2_ACCESS_KEY_ID --env ${r.ghEnv}       # 発行した Access Key ID を貼る`,
    );
    console.log(`gh secret set R2_SECRET_ACCESS_KEY --env ${r.ghEnv}   # 発行した Secret を貼る`);
  }
  console.log("# R2_ACCOUNT_ID は既存の CLOUDFLARE_ACCOUNT_ID を流用するので登録不要");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
