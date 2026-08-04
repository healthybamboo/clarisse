import { boolean, index, int, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";
import type { ReviewVerdict } from "../../../application/review/articleReview.ts";

/**
 * 編集元(MariaDB): 生成ジョブが作った成果物 1 件ぶんの記録。admin の運用データ（D1 へは写さない）。
 * 対応 DTO: {@link import("../../../application/jobs/generationJobItem.ts").GenerationJobItem}。
 *
 * ジョブ行は「何件中何件」と 1 行要約しか持たないので、**そのジョブが何を作ったか**は辿れない。
 * この表が 1 記事 = 1 行で成果物を残し、ジョブ詳細の一覧を成り立たせる。
 *
 * 審査の結果（`review_*`）は**審査していなければ NULL**。`published` は審査に通ってこのパイプラインが
 * 自動公開したかどうか（人が後から公開した場合は含まない——自動運用が何を出したかの記録なので）。
 *
 * `issue_id` は外部キーにしない——**記事を消してもジョブの記録は残す**（何を作ったかの履歴であって、
 * いま存在する記事の索引ではない）。画面は ID で引き直し、見つからなければ「削除済み」と出す。
 */
export const generationJobItems = mysqlTable(
  "generation_job_items",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    jobId: varchar("job_id", { length: 36 }).notNull(),
    position: int("position").notNull().default(0),
    topic: varchar("topic", { length: 512 }).notNull(),
    issueId: varchar("issue_id", { length: 36 }),
    error: text("error"),
    opinionGenerated: boolean("opinion_generated").notNull().default(false),
    opinionStanceCount: int("opinion_stance_count").notNull().default(0),
    opinionError: text("opinion_error"),
    reviewScore: int("review_score"),
    reviewVerdict: varchar("review_verdict", { length: 16 }).$type<ReviewVerdict>(),
    reviewNotes: text("review_notes"),
    // 機械チェックの内訳を JSON 配列で持つ。項目は増減するので列に割らない（増えるたび migration に
    // なるうえ、過去の行を後から埋められない）。読むのは admin の画面だけなので検索性も要らない。
    reviewChecks: text("review_checks"),
    published: boolean("published").notNull().default(false),
  },
  (t) => [index("ix_generation_job_items_job").on(t.jobId, t.position)],
);
