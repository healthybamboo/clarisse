import type { EventGraph } from "@clarisse/domain";

// 事象グラフの配信（publish）ポート。編集元 → 配信キャッシュ(D1) への写像を抽象化する。
// 実装は infrastructure/d1（D1EventGraphPublisher）。DI トークンは TOKENS.EVENT_GRAPH_PUBLISHER。

/**
 * 事象グラフの配信（publish）契約。
 *
 * 焦点まわりの近傍グラフを D1 へ写す。reader が再帰クエリなしで読めるよう、**焦点ごとに展開済みの枝**
 * （`v_event_branch`）も同時に作り直す（設計: design/EVENT_GRAPH.md §3）。写像は冪等。
 */
export interface EventGraphPublisher {
  /**
   * 焦点まわりのグラフを D1 へ反映する（公開済みの事象・リンクのみ）。
   * @param focalEventId - 中心に据える事象の ID。
   * @param graph - 焦点の近傍グラフ（公開済みに絞り込み済みでなくてよい）。
   * @param depth - 展開する深さ（焦点の直下が 1）。
   */
  publish(focalEventId: string, graph: EventGraph, depth: number): Promise<void>;

  /**
   * 焦点の展開済みの枝を D1 から除去する（事象・リンク自体は他の焦点から参照されうるので残す）。
   * @param focalEventId - 取り下げる焦点の事象 ID。
   */
  unpublish(focalEventId: string): Promise<void>;
}
