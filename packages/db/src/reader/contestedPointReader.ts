// 配信 D1 の型付き read（Workers 安全）。ビュー単位の汎用読み取り。
import { desc, eq } from "drizzle-orm";
import { pTopic, type VContestedPointRow, vContestedPoint } from "../schema/d1";
import type { ReaderDb } from "./readerDb";

/**
 * 「割れている issue」1 件と、その論点を扱う記事の slug。
 * @property topicSlug - 論点の事象を中心に据えている記事の slug。該当が無ければ `null`。
 */
export interface ContestedPointWithTopic extends VContestedPointRow {
  topicSlug: string | null;
}

/**
 * 「割れている issue」の派生ビュー `v_contested_point` を全件、分析件数の多い順で読む。
 *
 * 記事 slug を一緒に返すため `p_topic` を**外部結合**する（論点から記事へ遷移させるのに要る）。
 * 結合キーは `p_topic.focal_event_id` で、索引 `ix_p_topic_focal_event` が引ける。事象を中心に
 * 据えた記事がまだ無い論点もあるので内部結合にはしない（その場合 `topicSlug` は `null`）。
 *
 * i18n（`title`）は JSON 文字列のまま返す（ロケール解決は消費側）。
 * @param db - {@link ReaderDb}（`createReaderDb(env.DB)`）。
 * @returns {@link ContestedPointWithTopic} の配列。無ければ空配列。
 */
export async function readContestedPoints(db: ReaderDb): Promise<ContestedPointWithTopic[]> {
  const rows = await db
    .select({ point: vContestedPoint, topicSlug: pTopic.slug })
    .from(vContestedPoint)
    .leftJoin(pTopic, eq(pTopic.focalEventId, vContestedPoint.eventId))
    .orderBy(desc(vContestedPoint.analyzedCount));
  return rows.map((row) => ({ ...row.point, topicSlug: row.topicSlug }));
}
