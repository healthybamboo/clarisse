import type { ImageProvenance, Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";

/**
 * ヒーロー画像の出所を手で設定するユースケース。
 *
 * 出所は AI 生成の導線が自動で付けるが、**それはあくまで既定であって唯一の経路ではない**。
 * 別のツールで作った AI 画像を入稿することもあるので、編集者が後から明示できる必要がある
 * （自動で付いたものだけが AI 生成として扱われると、読者への表示義務を満たせない画像が残る）。
 *
 * 画像そのものは触らない（URL は差し替えない）。出所だけを書き換える。
 */
@injectable()
export class SetIssueHeroImageProvenance {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
  ) {}

  /**
   * ヒーロー画像の出所を設定する（`null` で記録を外す）。
   * @param issueId - 対象の Issue ID。
   * @param provenance - 設定する出所（{@link ImageProvenance}）。記録しないなら `null`。
   * @returns 更新後の {@link Issue}。
   * @throws {Error} Issue が存在しない、または画像が無いのに出所を付けようとした場合。
   * @throws {IssueValidationError} 更新後の Issue が不変条件を満たさない場合。
   */
  async execute(issueId: string, provenance: ImageProvenance | null): Promise<Issue> {
    const current = await this.repository.findById(issueId);
    if (!current) {
      throw new Error(`イシューが見つかりません（id: ${issueId}）。`);
    }
    // 画像が無いのに出所だけあると、次に入稿した別の画像へ出所が引き継がれてしまう。
    if (provenance !== null && current.heroImageUrl === null) {
      throw new Error(
        "画像が設定されていないため、出所を記録できません。先に画像を用意してください。",
      );
    }

    const updated = this.inputMapper.map({
      ...this.commandMapper.map(current),
      heroImageProvenance: provenance,
    });
    if (!updated.isValid()) {
      throw new IssueValidationError(updated);
    }
    await this.repository.save(updated);
    return updated;
  }
}
