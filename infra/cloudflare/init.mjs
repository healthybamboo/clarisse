// Cloudflare の D1 を REST API で初期化する（wrangler の OAuth ログイン不要）。
// reader は Workers 構成（wrangler deploy）なので Pages プロジェクトは作らない。
// 冪等: 既存なら作成せず既存値を使う。作成/取得した D1 の database_id を最後にまとめて表示し、
// GitHub Environment(vars) へ流し込む gh コマンドも出力する。
//
// 必要な env（GitHub Actions ではなくローカル/CI で手動実行する想定）:
//   CLOUDFLARE_API_TOKEN  … D1:Edit を持つトークン（機密）
//   CLOUDFLARE_ACCOUNT_ID … 対象アカウント ID
// 実行:
//   CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node infra/cloudflare/init.mjs
//   （= pnpm cf:init）
//
// 作るもの:
//   - D1: clarisse(production) / clarisse-stg(staging)

const API = "https://api.cloudflare.com/client/v4";

// production=本番 D1、staging=ステージング D1。
const DATABASES = [
  { name: "clarisse", ghEnv: "production" },
  { name: "clarisse-stg", ghEnv: "staging" },
];

/** 必須 env を読む。無ければ即座に失敗させる。 */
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
 * Cloudflare API を叩く薄いラッパ。success=false は例外にする。
 */
async function cf(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${API_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok || json.success === false) {
    const detail = JSON.stringify(json.errors ?? json);
    throw new Error(`Cloudflare API ${method} ${path} failed (${res.status}): ${detail}`);
  }
  return json.result;
}

/**
 * 名前の D1 を確保する。既にあれば作らずその uuid を返す（冪等）。
 * @returns 作成/既存の database_id。
 */
async function ensureD1(name) {
  const list = await cf(`/accounts/${ACCOUNT_ID}/d1/database?name=${encodeURIComponent(name)}`);
  const found = Array.isArray(list) ? list.find((d) => d.name === name) : null;
  if (found) {
    console.log(`D1 '${name}': already exists (${found.uuid})`);
    return found.uuid;
  }
  const created = await cf(`/accounts/${ACCOUNT_ID}/d1/database`, {
    method: "POST",
    body: { name },
  });
  console.log(`D1 '${name}': created (${created.uuid})`);
  return created.uuid;
}

async function main() {
  const ids = {};
  for (const db of DATABASES) {
    ids[db.ghEnv] = await ensureD1(db.name);
  }

  console.log("\n--- D1 database ids ---");
  for (const db of DATABASES) {
    console.log(`${db.ghEnv.padEnd(11)} ${db.name.padEnd(14)} ${ids[db.ghEnv]}`);
  }

  console.log("\n--- push ids into GitHub Environment vars ---");
  for (const db of DATABASES) {
    console.log(
      `gh variable set CLOUDFLARE_D1_DATABASE_ID --env ${db.ghEnv} --body "${ids[db.ghEnv]}"`,
    );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
