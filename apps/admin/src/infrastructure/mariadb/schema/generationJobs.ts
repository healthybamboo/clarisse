import { index, int, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import type { GenerationJobKind } from "../../../application/jobs/generationJobKind.ts";
import type { GenerationJobState } from "../../../application/jobs/generationJobState.ts";

/**
 * 編集元(MariaDB): バックグラウンド生成ジョブ。ドメインではなく admin の運用データ
 * （D1 へは写さない）。対応 DTO: {@link import("../../../application/jobs/generationJob.ts").GenerationJob}。
 *
 * ジョブは同一プロセス内で走るが、**状態はすべてこの表に持つ**。Pod が落ちても行が残るので、
 * 起動時に `running` の取り残しを失敗として記録し直し、`queued` を積み直せる。
 *
 * `params` は種別ごとの入力を畳んだ JSON（形は `generationJobParams.ts` が定義する）。種別を
 * 増やしても列を増やさずに済む。`total`/`done` は進捗（何件中何件）で、時刻は他テーブルと同じく
 * `timestamp`（`dateStrings: true` なので読み出しは `YYYY-MM-DD HH:mm:ss` の文字列・UTC）。
 * `created_at` 以外は「まだ起きていない」を `NULL` で表す。
 */
export const generationJobs = mysqlTable(
  "generation_jobs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    kind: varchar("kind", { length: 32 }).$type<GenerationJobKind>().notNull(),
    state: varchar("state", { length: 16 }).$type<GenerationJobState>().notNull(),
    label: varchar("label", { length: 512 }).notNull(),
    params: text("params").notNull(),
    totalCount: int("total_count").notNull().default(0),
    doneCount: int("done_count").notNull().default(0),
    summary: text("summary"),
    error: text("error"),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    startedAt: timestamp("started_at", { mode: "string" }),
    finishedAt: timestamp("finished_at", { mode: "string" }),
  },
  (t) => [index("ix_generation_jobs_state").on(t.state)],
);
