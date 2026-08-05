// 編集元(MariaDB) スキーマの唯一の定義。対象ごとに 1 ファイル 1 テーブルで分割し、各ファイルの
// TSDoc が対応するドメインエンティティ（@clarisse/domain）へリンクする。ここはサブバレル。
//
// 編集元は全状態（下書き含む）と内部項目（editor_note・監査列）を持つ。D1（配信）には公開済みの
// 行だけを写す。ここを変更 → `pnpm --filter clarisse-admin db:generate` で migration を生成 →
// アプリ起動時に自動適用（db.ts の migrateMariaDb）。出荷済み migration は編集せず新規追加する。
export * from "./adSlots.ts";
export * from "./aiCredentials.ts";
export * from "./aiSettings.ts";
export * from "./articles.ts";
export * from "./categories.ts";
export * from "./causalLinks.ts";
export * from "./events.ts";
export * from "./generationJobItems.ts";
export * from "./generationJobs.ts";
export * from "./generationSchedule.ts";
export * from "./imageAssets.ts";
export * from "./issues.ts";
export * from "./notificationSettings.ts";
export * from "./opinionMaps.ts";
export * from "./outlets.ts";
export * from "./pipelineSettings.ts";
export * from "./regions.ts";
export * from "./scheduleRuns.ts";
export * from "./stances.ts";
