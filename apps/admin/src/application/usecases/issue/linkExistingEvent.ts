import type { Issue, NodePosition } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { LinkEventToFocal } from "../event/linkEventToFocal.ts";

/**
 * 既存の事象を、このイシューの焦点へ原因/未来としてリンクするユースケース。
 *
 * リンクを張る処理そのものは Issue に依存しない（共有グラフの操作）ので
 * {@link LinkEventToFocal} に委譲し、本ユースケースは「issue → 焦点事象」の解決と、更新後の
 * Issue の再読込だけを担う。
 */
@injectable()
export class LinkExistingEvent {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.LINK_EVENT_TO_FOCAL) private readonly linkToFocal: LinkEventToFocal,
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

    await this.linkToFocal.execute(focalEventId, eventId, direction);

    const updated = await this.repository.findById(issueId);
    if (!updated) {
      throw new Error(`イシューが見つかりません（id: ${issueId}）。`);
    }
    return updated;
  }
}
