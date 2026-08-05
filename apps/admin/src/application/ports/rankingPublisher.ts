import type { RankedTopic } from "../usecases/ranking/rankedTopic.ts";

// ランキングを配信キャッシュ（D1）へ反映する契約。admin が唯一の消費者なので application 層に置き、
// infrastructure（D1 アダプタ）が実装する。

/**
 * ランキングを配信キャッシュへ反映する契約。
 */
export interface RankingPublisher {
  /**
   * ランキングを**丸ごと置き換える**。
   *
   * 順位は入れ替わるうえ件数も増減するので、差分更新ではなく総入れ替えにする（古い順位が
   * residue として残らない）。
   * @param entries - 配信する {@link RankedTopic}（順位昇順）。空なら全消しになる。
   */
  replace(entries: readonly RankedTopic[]): Promise<void>;
}
