import { OpinionMap, type Outlet, PublishStatus } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { OpinionMapPublisher } from "../../ports/opinionMapPublisher.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";
import type { OutletRepository } from "../../ports/outletRepository.ts";

/**
 * 意見マップを配信キャッシュ（D1）へ publish するユースケース。
 *
 * 編集元（MariaDB）から意見マップを読み、立場が参照する媒体を解決して {@link OpinionMapPublisher} へ
 * 渡す（投影で `p_media_outlet` を書けるようにする）。D1 反映後、編集元の状態を
 * {@link PublishStatus.Published} に更新する（配信は冪等なので順序は D1 → 編集元）。
 */
@injectable()
export class PublishOpinionMap {
  constructor(
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly repository: OpinionMapRepository,
    @inject(TOKENS.OUTLET_REPOSITORY) private readonly outlets: OutletRepository,
    @inject(TOKENS.OPINION_MAP_PUBLISHER) private readonly publisher: OpinionMapPublisher,
  ) {}

  /**
   * 意見マップ 1 件を D1 へ publish し、編集元の状態を公開にする。
   * @param opinionMapId - publish する意見マップの ID。
   * @returns publish 後の {@link OpinionMap}（公開状態）。
   * @throws {Error} 意見マップが存在しない・立場の参照媒体が見つからない場合。
   */
  async execute(opinionMapId: string): Promise<OpinionMap> {
    const map = await this.repository.findById(opinionMapId);
    if (!map) {
      throw new Error(`意見マップが見つかりません: ${opinionMapId}`);
    }

    const outlets = new Map<string, Outlet>();
    for (const stance of map.stances) {
      if (outlets.has(stance.outletId)) continue;
      const outlet = await this.outlets.findById(stance.outletId);
      if (!outlet) {
        throw new Error(`立場の参照する媒体が見つかりません: ${stance.outletId}`);
      }
      outlets.set(outlet.id, outlet);
    }

    await this.publisher.publish(map, outlets);

    const published = new OpinionMap({
      id: map.id,
      topicId: map.topicId,
      regionId: map.regionId,
      question: map.question,
      axis: map.axis,
      stances: map.stances,
      status: PublishStatus.Published,
    });
    await this.repository.save(published);
    return published;
  }
}
