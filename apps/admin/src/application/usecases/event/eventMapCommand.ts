// 事象を中心にした編集（issue を作らない編集セッション）で使う「地図」の表現。イシュー編集と
// まったく同じノード/エッジのコマンド形（`CausalNodeCommand` / `CausalEdgeCommand`）を使うので、
// 因果マップタブの UI とスキーマ（zod）をそのまま流用できる。違いは器（Issue）が無いことだけ。
import type { CausalEdgeCommand, CausalNodeCommand } from "../issue/newIssueCommand.ts";

/** 焦点から切り出す近傍の深さ（イシューの因果マップと同じ広さで揃える）。 */
export const EVENT_MAP_DEPTH = 8;

/**
 * 事象を中心に切り出した編集用の地図（ノード/エッジのコマンド）。
 * @property nodes - 焦点・原因・未来のノード（{@link CausalNodeCommand}）。
 * @property edges - ノード間のエッジ（{@link CausalEdgeCommand}）。ID は実リンクの ID。
 */
export interface EventMapCommand {
  nodes: CausalNodeCommand[];
  edges: CausalEdgeCommand[];
}
