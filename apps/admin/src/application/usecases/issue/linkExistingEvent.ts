import { CausalLink, type Issue, NodePosition, Weight } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";

/** リンク済みか判定するために焦点近傍を切り出す深さ（イシューのグラフは小さいので広めで十分）。 */
const LINK_CHECK_DEPTH = 8;

/** 既存事象を焦点へ結ぶときの既定の強さ（後でインスペクタの weight で調整できる）。 */
const DEFAULT_WEIGHT = 0.5;

/**
 * 既存の事象を、このイシューの焦点へ原因/未来としてリンクするユースケース。
 *
 * 「新しく作る」のではなく**共有の事象を再利用**する（設計: design/EVENT_GRAPH.md, approach B）。
 * 事象グラフに**リンクを 1 本張るだけ**（事象は既に存在するので作らない）。原因は事象→焦点、
 * 未来は焦点→事象。ドメインの `CausalMap` を経由せず {@link EventGraphRepository} へ直接書く。
 */
@injectable()
export class LinkExistingEvent {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
  ) {}

  /**
   * 既存事象を焦点へリンクして保存し、更新後の Issue を返す。
   * @param issueId - 対象の Issue ID。
   * @param eventId - リンクする既存事象の ID。
   * @param direction - 焦点から見た向き（原因 or 未来）。
   * @returns 更新後の {@link Issue}。
   * @throws {Error} Issue・焦点・事象が存在しない、焦点自身、または既にリンク済みの場合。
   */
  async execute(
    issueId: string,
    eventId: string,
    direction: NodePosition.Cause | NodePosition.Future,
  ): Promise<Issue> {
    const issue = await this.repository.findById(issueId);
    if (!issue) {
      throw new Error(`イシューが見つかりません（id: ${issueId}）。`);
    }
    const focalEventId = issue.focalEventId;
    if (focalEventId === null) {
      throw new Error("焦点ノードがありません。");
    }
    const event = await this.graphs.findEvent(eventId);
    if (!event) {
      throw new Error(`事象が見つかりません（id: ${eventId}）。`);
    }
    if (eventId === focalEventId) {
      throw new Error("焦点そのものはリンクできません。");
    }

    const graph = await this.graphs.findGraphAround(focalEventId, LINK_CHECK_DEPTH);
    if (graph.events.some((e) => e.id === eventId)) {
      throw new Error(`この事象は既にこの地図にあります: ${t(event.title, "ja")}`);
    }

    // 原因は 事象→焦点、未来は 焦点→事象。同じ端点から伸びる既存リンク数を表示順にする。
    const [fromEventId, toEventId] =
      direction === NodePosition.Cause ? [eventId, focalEventId] : [focalEventId, eventId];
    const order = graph.links.filter((link) =>
      direction === NodePosition.Cause
        ? link.toEventId === focalEventId
        : link.fromEventId === focalEventId,
    ).length;

    await this.graphs.saveLink(
      new CausalLink({
        id: `ln-${eventId}`,
        fromEventId,
        toEventId,
        weight: new Weight(DEFAULT_WEIGHT),
        order,
      }),
    );

    const updated = await this.repository.findById(issueId);
    if (!updated) {
      throw new Error(`イシューが見つかりません（id: ${issueId}）。`);
    }
    return updated;
  }
}
