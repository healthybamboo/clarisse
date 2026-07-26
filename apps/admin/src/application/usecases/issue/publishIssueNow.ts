import { PublishStatus } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";
import { PublishIssues } from "./publishIssues.ts";

/**
 * Issue を一覧から一発で「公開」にするユースケース。
 *
 * 従来は「メタタブで公開状態を変える」→「配信」の 2 手が要り UX が悪かった。ここでは状態遷移
 * （下書き→公開・公開時刻の付与）と配信キャッシュ(D1)への反映を 1 操作でまとめて行う。配信に
 * 失敗したら状態を元へ戻し、「公開なのに未配信」の中途半端を残さない。D1 反映は既存の
 * {@link PublishIssues}（閉包検証つき）へ委譲する。
 */
@injectable()
export class PublishIssueNow {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
    @inject(PublishIssues) private readonly publish: PublishIssues,
  ) {}

  /**
   * Issue を公開状態にして D1 へ配信する（未公開なら状態遷移も行う）。
   * @param id - 対象の Issue ID。
   * @param nowIso - 公開時刻を初めて付けるときの現在時刻（ISO 8601 UTC）。interface 層が渡す。
   * @throws {Error} Issue が見つからない・配信に失敗した場合（理由は日本語で読める）。
   * @throws {IssueValidationError} 状態遷移後の Issue が不変条件を満たさない場合。
   */
  async execute(id: string, nowIso: string): Promise<void> {
    const current = await this.repository.findById(id);
    if (!current) {
      throw new Error(`イシューが見つかりません（id: ${id}）。`);
    }
    const wasPublished = current.status === PublishStatus.Published;
    if (!wasPublished) {
      const next = this.commandMapper.map(current);
      const updated = this.inputMapper.map({
        ...next,
        status: PublishStatus.Published,
        publishedAt: current.publishedAt ?? nowIso,
      });
      if (!updated.isValid()) {
        throw new IssueValidationError(updated);
      }
      await this.repository.save(updated);
    }
    try {
      await this.publish.execute(id);
    } catch (error) {
      // 配信に失敗したら公開状態を元（下書き・元の公開時刻）へ戻す。
      if (!wasPublished) {
        await this.repository.save(current);
      }
      throw error;
    }
  }
}
