import { PublishStatus } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssuePublisher } from "../../ports/issuePublisher.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";

/**
 * Issue を一覧から一発で「下書きに戻す」ユースケース。
 *
 * 公開状態を下書きへ戻し、配信キャッシュ(D1)から除去する（reader から取り下げる）。編集元の
 * 因果マップ・メタは残す（再公開で戻せる）。D1 からの除去は {@link IssuePublisher.unpublish} に委譲。
 * あわせて最終適用日時をクリアし、配信状態を「未配信」へ戻す。
 */
@injectable()
export class UnpublishIssue {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
    @inject(TOKENS.ISSUE_PUBLISHER) private readonly publisher: IssuePublisher,
  ) {}

  /**
   * Issue を下書きへ戻し、D1 から取り下げる。
   * @param id - 対象の Issue ID。
   * @throws {Error} Issue が見つからない場合。
   * @throws {IssueValidationError} 状態遷移後の Issue が不変条件を満たさない場合。
   */
  async execute(id: string): Promise<void> {
    const current = await this.repository.findById(id);
    if (!current) {
      throw new Error(`イシューが見つかりません（id: ${id}）。`);
    }
    if (current.status !== PublishStatus.Draft) {
      const next = this.commandMapper.map(current);
      const updated = this.inputMapper.map({ ...next, status: PublishStatus.Draft });
      if (!updated.isValid()) {
        throw new IssueValidationError(updated);
      }
      await this.repository.save(updated);
    }
    await this.publisher.unpublish(id);
    // reader から消えたので「未配信」へ戻す（再公開するまで配信済みバッジを出さない）。
    await this.repository.clearPublishedMark(id);
  }
}
