/**
 * 因果マップの有向エッジ（from → to）。
 * @property id 一意な ID。
 * @property issueId 所属イシューの ID。
 * @property fromNodeId 起点ノードの ID。
 * @property toNodeId 終点ノードの ID。
 * @property weight 関係の強さ（0–1）。
 * @property isDisputed 因果関係自体に異論があるか。
 */
export interface CausalEdge {
  id: string;
  issueId: string;
  fromNodeId: string;
  toNodeId: string;
  weight?: number | null;
  isDisputed: boolean;
}
