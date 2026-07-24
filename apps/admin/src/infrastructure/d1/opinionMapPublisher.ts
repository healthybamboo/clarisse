import type { D1Target, WranglerD1Publisher } from "@clarisse/db/node";
import type { OpinionMap, Outlet } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import type { OpinionMapPublisher } from "../../application/ports/opinionMapPublisher.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { OpinionMapProjector } from "./opinionMapProjector.ts";

/**
 * OpinionMap 集約の D1 配信実装（{@link OpinionMapPublisher}）。
 *
 * {@link OpinionMapProjector} で SQL 文列に写し、`@clarisse/db/node` の WranglerD1Publisher へ委譲して
 * wrangler で反映する。publish ユースケースがコンストラクタ注入で受け取る（ポート経由）。
 */
@injectable()
export class D1OpinionMapPublisher implements OpinionMapPublisher {
  constructor(
    @inject(TOKENS.OPINION_MAP_PROJECTOR) private readonly projector: OpinionMapProjector,
    @inject(TOKENS.WRANGLER_D1_PUBLISHER) private readonly wrangler: WranglerD1Publisher,
    @inject(TOKENS.D1_TARGET) private readonly target: D1Target,
  ) {}

  /**
   * 意見マップ（と参照媒体）を D1 へ反映する。
   * @param opinionMap - 公開する {@link OpinionMap}。
   * @param outlets - 立場が参照する公開済み {@link Outlet}（`outletId` で引ける）。
   */
  async publish(opinionMap: OpinionMap, outlets: ReadonlyMap<string, Outlet>): Promise<void> {
    await this.wrangler.apply(this.projector.publishStatements(opinionMap, outlets), this.target);
  }

  /**
   * 意見マップを D1 から除去する。
   * @param opinionMapId - 取り下げる意見マップの ID。
   */
  async unpublish(opinionMapId: string): Promise<void> {
    await this.wrangler.apply(this.projector.unpublishStatements(opinionMapId), this.target);
  }
}
