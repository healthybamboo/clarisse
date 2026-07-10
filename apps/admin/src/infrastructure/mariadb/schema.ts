// admin の編集元（MariaDB）スキーマの唯一の定義（Drizzle）。
// ここを変更 → `pnpm --filter clarisse-admin db:generate` で migration を生成 →
// アプリ起動時に自動適用（db.ts）。
//
// 本 PR は環境セットアップにスコープを絞るため、編集元テーブル（issues など）はまだ定義しない。
// ドメイン確定後にここへ mysqlTable を追加していく。
export {};
