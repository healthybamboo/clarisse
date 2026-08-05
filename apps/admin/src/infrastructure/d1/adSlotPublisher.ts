import type { AdSlot } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import type { AdSlotPublisher } from "../../application/ports/adSlotPublisher.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { AdSlotProjector } from "./adSlotProjector.ts";
import type { D1StatementSink } from "./d1StatementSink.ts";

/**
 * 広告枠設定の D1 配信実装（{@link AdSlotPublisher}）。
 *
 * {@link AdSlotProjector} で SQL 文列に写し、{@link D1StatementSink} へ委譲して反映する。
 */
@injectable()
export class D1AdSlotPublisher implements AdSlotPublisher {
  constructor(
    @inject(TOKENS.AD_SLOT_PROJECTOR) private readonly projector: AdSlotProjector,
    @inject(TOKENS.D1_STATEMENT_SINK) private readonly sink: D1StatementSink,
  ) {}

  /**
   * 枠設定を配信する。
   * @param slot - 配信する {@link AdSlot}。
   */
  async publish(slot: AdSlot): Promise<void> {
    await this.sink.apply(this.projector.publishStatements(slot));
  }
}
