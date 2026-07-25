import type { Category, EventGraph, Issue } from "@clarisse/domain";

/**
 * {@link TopicCardMapper} の入力（`v_topic_card` を作るのに要る 3 つをまとめた中間型）。
 *
 * 代表確率（原因/未来の lead confidence）は焦点まわりの事象グラフから導くので、Issue・Category に
 * 加えて焦点近傍の {@link EventGraph} を渡す（マッパーは純粋なまま。グラフ取得は呼び出し側の責務）。
 * @property issue - 対象の {@link Issue}（焦点は {@link Issue.focalEventId}）。
 * @property category - Issue が参照する公開済み {@link Category}。
 * @property graph - 焦点近傍の {@link EventGraph}（原因/未来の代表確率を導く元）。焦点が無ければ空。
 */
export interface TopicCardSource {
  issue: Issue;
  category: Category;
  graph: EventGraph;
}
