// D1（配信）スキーマの唯一の定義（ここで 1 度だけ定義する）。
// ここを変更 → `pnpm --filter @clarisse/db db:generate` で migration を生成 →
// wrangler d1 migrations apply で適用。手書き DDL / 手書き型は作らない。
// 規約: id=TEXT / bool=INTEGER(0|1) / i18n=TEXT(JSON) / 時刻=TEXT(ISO8601)。
//
// 本 PR は環境セットアップにスコープを絞るため、配信テーブル（categories / issues など）は
// まだ定義しない。ドメイン確定後にここへ sqliteTable を追加していく。
export {};
