import { inject, injectable } from "tsyringe";
import type { RankingPublisher } from "../../application/ports/rankingPublisher.ts";
import type { RankedTopic } from "../../application/usecases/ranking/rankedTopic.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { D1StatementSink } from "./d1StatementSink.ts";
import type { RankingProjector } from "./rankingProjector.ts";

/**
 * ランキングの D1 配信実装（{@link RankingPublisher}）。
 *
 * {@link RankingProjector} で SQL 文列に写し、{@link D1StatementSink} へ委譲して反映する
 * （ローカルは wrangler、remote は D1 REST API、と実行手段は sink 側で切り替わる）。
 */
@injectable()
export class D1RankingPublisher implements RankingPublisher {
  constructor(
    @inject(TOKENS.RANKING_PROJECTOR) private readonly projector: RankingProjector,
    @inject(TOKENS.D1_STATEMENT_SINK) private readonly sink: D1StatementSink,
  ) {}

  /**
   * ランキングを丸ごと置き換える。
   * @param entries - 配信する {@link RankedTopic}（順位昇順）。
   */
  async replace(entries: readonly RankedTopic[]): Promise<void> {
    await this.sink.apply(this.projector.replaceStatements(entries));
  }
}
