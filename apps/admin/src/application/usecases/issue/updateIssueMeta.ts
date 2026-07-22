import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { IssueMetaCommand } from "./issueMetaCommand.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";

/**
 * 既存 Issue のメタ（slug・カテゴリ・見出し・リード・公開状態・公開時刻）だけを更新する。
 *
 * 内包する因果マップは読み込んだものをそのまま持ち越す（メタ編集でマップを失わせない）。
 */
@injectable()
export class UpdateIssueMeta {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
  ) {}

  /**
   * メタを差し替えて保存し、更新後の Issue を返す。
   * @param command - interface 層で検証済みの {@link IssueMetaCommand}。
   * @returns 更新後の {@link Issue}。
   * @throws {Error} 対象の Issue が存在しない場合。
   * @throws {IssueValidationError} 更新後の Issue がドメイン不変条件を満たさない場合。
   */
  async execute(command: IssueMetaCommand): Promise<Issue> {
    const current = await this.repository.findById(command.id);
    if (!current) {
      throw new Error(`issue not found: ${command.id}`);
    }
    const next = this.commandMapper.map(current);
    const updated = this.inputMapper.map({
      ...next,
      slug: command.slug,
      categoryId: command.categoryId,
      title: command.title,
      lead: command.lead,
      status: command.status,
      publishedAt: command.publishedAt,
    });
    if (!updated.isValid()) {
      throw new IssueValidationError(updated);
    }
    await this.repository.save(updated);
    return updated;
  }
}
