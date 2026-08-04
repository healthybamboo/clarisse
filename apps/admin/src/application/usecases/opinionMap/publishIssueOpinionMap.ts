import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";
import { PublishOpinionMap } from "./publishOpinionMap.ts";

/**
 * issue に紐づく意見マップをまとめて配信キャッシュ（D1）へ publish するユースケース。
 *
 * 記事の publish（{@link PublishIssues}）は issue・カテゴリ・事象グラフしか投影せず、意見マップは
 * 別の集約として別経路で publish する。手動の公開導線はその 1 手を明示的に踏むが、**自動公開は
 * 記事しか publish していなかった**——結果、reader には記事だけが出て「各媒体がどう報じたか」が
 * 欠けた状態になっていた。自動公開の段からこのユースケースを呼べるように、issue ID から意見マップを
 * 引き当てる手順をここへ閉じる（呼び出し側にリポジトリを 2 つ注ぐより、探し方を 1 箇所に置く）。
 *
 * 意見マップが無い issue は正常系として 0 件を返す（意見マップは必須ではない）。
 */
@injectable()
export class PublishIssueOpinionMap {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository,
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly maps: OpinionMapRepository,
    @inject(PublishOpinionMap) private readonly publish: PublishOpinionMap,
  ) {}

  /**
   * issue の焦点事象に紐づく意見マップをすべて publish する。
   * @param issueId - 対象の issue ID。
   * @returns publish した意見マップの数。紐づく意見マップが無ければ 0。
   * @throws {Error} issue が見つからない・意見マップの publish に失敗した場合。
   */
  async execute(issueId: string): Promise<number> {
    const issue = await this.issues.findById(issueId);
    if (!issue) {
      throw new Error(`イシューが見つかりません（id: ${issueId}）。`);
    }
    // 意見マップは焦点事象に紐づく。焦点が無い issue は意見マップも持たない。
    if (issue.focalEventId === null) return 0;

    const maps = await this.maps.findByEvent(issue.focalEventId);
    for (const map of maps) {
      await this.publish.execute(map.id);
    }
    return maps.length;
  }
}
