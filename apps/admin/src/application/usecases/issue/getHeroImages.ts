import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { HeroImageEntry } from "./heroImageEntry.ts";

/**
 * 記事に設定されているヘッダー画像の一覧を取るユースケース。
 *
 * 「どのニュースに紐づいていて、どの URL で保持されているか」を追うための読み取り。集約は
 * 組み立てないので、記事が増えてもクエリは 1 本のまま。
 */
@injectable()
export class GetHeroImages {
  constructor(@inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository) {}

  /**
   * 画像を持つ記事を一覧で取る。
   * @returns 画像 1 件 = 1 行の {@link HeroImageEntry}。1 件も無ければ空配列。
   */
  async execute(): Promise<HeroImageEntry[]> {
    return this.repository.findHeroImages();
  }
}
