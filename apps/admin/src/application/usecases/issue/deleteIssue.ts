import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssuePublisher } from "../../ports/issuePublisher.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";
import { DeleteOpinionMap } from "../opinionMap/deleteOpinionMap.ts";

/**
 * Issue を完全に削除するユースケース。
 *
 * **消す前に配信先から取り下げる**。編集元から先に消すと、reader（D1）に記事が残ったまま
 * 取り下げる手掛かりを失う——見えている記事を消せなくなるので、順序は「D1 → 編集元」で固定する。
 *
 * 意見マップは issue と 1 対 1 なので**一緒に消す**（残しても参照元の無い立場の集まりになるだけで、
 * D1 には公開済みのまま残ってしまう）。意見マップも同じ理由で D1 から先に取り下げる
 * （{@link DeleteOpinionMap} がその順序を持つ）。
 *
 * 因果マップのノード・エッジは issue と同じ集約なのでリポジトリの削除に含まれる。事象そのもの
 * （`events`）は**他の issue と共有しうる**ので消さない。
 */
@injectable()
export class DeleteIssue {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_PUBLISHER) private readonly publisher: IssuePublisher,
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly opinionMaps: OpinionMapRepository,
    @inject(DeleteOpinionMap) private readonly deleteOpinionMap: DeleteOpinionMap,
  ) {}

  /**
   * Issue と、それに紐づく意見マップを削除する。
   *
   * 公開中かどうかに関わらず、まず配信キャッシュ(D1)から取り下げてから編集元を消す。
   * @param id - 削除する Issue の ID。
   * @throws {Error} Issue が見つからない場合。
   */
  async execute(id: string): Promise<void> {
    const issue = await this.repository.findById(id);
    if (!issue) {
      throw new Error(`イシューが見つかりません（id: ${id}）。`);
    }

    if (issue.focalEventId !== null) {
      for (const map of await this.opinionMaps.findByEvent(issue.focalEventId)) {
        await this.deleteOpinionMap.execute(map.id);
      }
    }

    // 未公開でも取り下げは呼ぶ（配信済みかどうかを取り違えて reader に残すより、空振りする方が安全）。
    await this.publisher.unpublish(id);
    await this.repository.delete(id);
  }
}
