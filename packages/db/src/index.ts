// @clarisse/db — 永続化層（persistence）のスキャフォルド。Workers 安全なエントリ。
// D1 スキーマ・マッパ・reader はドメイン確定後に追加する（本 PR は環境セットアップに限定）。
// D1 への書き込み（wrangler 実行）は Node 専用の `@clarisse/db/node` に置く（web からは import しない）。
export * as schema from "./schema/d1";
