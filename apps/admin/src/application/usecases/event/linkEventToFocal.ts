import { CausalLink, NodePosition, Weight } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";
import { parentLinkIdFor } from "./eventGraphIds.ts";
import { EVENT_MAP_DEPTH } from "./eventMapCommand.ts";

/** 既存事象を焦点へ結ぶときの既定の強さ（後でインスペクタの weight で調整できる）。 */
const DEFAULT_WEIGHT = 0.5;

/**
 * 既存の事象を、ある焦点事象へ原因/未来としてリンクするユースケース。
 *
 * 「新しく作る」のではなく**共有の事象を再利用**する（設計: design/EVENT_GRAPH.md, approach B）。
 * 事象グラフに**リンクを 1 本張るだけ**（事象は既に存在するので作らない）。原因は 事象→焦点、
 * 未来は 焦点→事象。Issue を介さないので、イシュー編集からも事象中心の編集からも同じように使える
 * （イシュー編集は `LinkExistingEvent` が issue の焦点を解決して本ユースケースへ委譲する）。
 */
@injectable()
export class LinkEventToFocal {
  constructor(
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
  ) {}

  /**
   * 既存事象を焦点へリンクして保存する。
   * @param focalEventId - 中心に据えている事象の ID。
   * @param eventId - リンクする既存事象の ID。
   * @param direction - 焦点から見た向き（原因 or 未来）。
   * @returns なし。
   * @throws {Error} 焦点・事象が存在しない、焦点自身、または既にこの地図にある場合。
   */
  async execute(
    focalEventId: string,
    eventId: string,
    direction: NodePosition.Cause | NodePosition.Future,
  ): Promise<void> {
    const event = await this.graphs.findEvent(eventId);
    if (!event) {
      throw new Error(`事象が見つかりません（id: ${eventId}）。`);
    }
    if (eventId === focalEventId) {
      throw new Error("焦点そのものはリンクできません。");
    }

    const graph = await this.graphs.findGraphAround(focalEventId, EVENT_MAP_DEPTH);
    if (!graph.findEvent(focalEventId)) {
      throw new Error(`事象が見つかりません（id: ${focalEventId}）。`);
    }
    if (graph.events.some((e) => e.id === eventId)) {
      throw new Error(`この事象は既にこの地図にあります: ${t(event.title, "ja")}`);
    }

    // 原因は 事象→焦点、未来は 焦点→事象。同じ端点から伸びる既存リンク数を表示順にする。
    const isCause = direction === NodePosition.Cause;
    const [fromEventId, toEventId] = isCause ? [eventId, focalEventId] : [focalEventId, eventId];
    const order = graph.links.filter((link) =>
      isCause ? link.toEventId === focalEventId : link.fromEventId === focalEventId,
    ).length;

    await this.graphs.saveLink(
      new CausalLink({
        id: parentLinkIdFor(eventId),
        fromEventId,
        toEventId,
        weight: Weight.of(DEFAULT_WEIGHT),
        order,
      }),
    );
  }
}
