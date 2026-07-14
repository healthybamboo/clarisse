// @clarisse/db — 永続化層（persistence）。Workers 安全なエントリ。
// D1 スキーマ（schema）と 行↔ドメインのマッパ（mapper）を公開する。reader は後続で追加。
// D1 への書き込み（wrangler 実行）は Node 専用の `@clarisse/db/node` に置く（web からは import しない）。

export * from "./mapper";
export * from "./publish";
export * as schema from "./schema/d1";
