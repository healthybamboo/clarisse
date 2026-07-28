import { OpinionMap, type Outlet, PublishStatus } from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { Clock } from "../../ports/clock.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { OpinionMapPublisher } from "../../ports/opinionMapPublisher.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";
import type { OutletRepository } from "../../ports/outletRepository.ts";

/**
 * 意見マップを配信キャッシュ（D1）へ publish するユースケース。
 *
 * 編集元（MariaDB）から意見マップを読み、立場が参照する媒体を解決して {@link OpinionMapPublisher} へ
 * 渡す（投影で `p_media_outlet` を書けるようにする）。あわせて紐づく issue の見出しを渡し、トップの
 * 「割れている issue」ティッカー行のラベルに焼き込む。D1 反映後、編集元の状態を
 * {@link PublishStatus.Published} に更新する（配信は冪等なので順序は D1 → 編集元）。最後に最終適用
 * 日時を記録し、以後の編集を admin 上で「未適用（要再配信）」と示せるようにする。
 */
@injectable()
export class PublishOpinionMap {
  constructor(
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly repository: OpinionMapRepository,
    @inject(TOKENS.OUTLET_REPOSITORY) private readonly outlets: OutletRepository,
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository,
    @inject(TOKENS.OPINION_MAP_PUBLISHER) private readonly publisher: OpinionMapPublisher,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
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

    // 論点は issue そのものなので、ティッカーのラベル用に紐づく issue の見出しを解決して渡す
    // （意見マップの eventId ＝ issue の焦点事象）。見つからなければ空の見出しで publish する。
    const issue = (await this.issues.findAll()).find((i) => i.focalEventId === map.eventId);
    const issueTitle: I18nText = issue?.title ?? { en: "", ja: "" };
    await this.publisher.publish(map, outlets, issueTitle);

    const published = new OpinionMap({
      id: map.id,
      eventId: map.eventId,
      axis: map.axis,
      stances: map.stances,
      status: PublishStatus.Published,
    });
    await this.repository.save(published);
    // 状態の保存で `updated_at` が動くので、最終適用日時の記録は必ず save のあとに行う
    // （先に記録すると保存で updated_at が追い越し「配信直後なのに未適用」に見える）。
    await this.repository.markPublished(published.id, this.clock.nowIso());
    return published;
  }
}
