import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";

/**
 * ある事象を焦点にしている Issue を集めるユースケース。
 *
 * 事象中心の編集画面で「この事象は既に issue になっているか」を示すために使う（同じ事象から
 * 何本も下書きを起こしてしまうのを防ぐ）。同じ事象を複数の issue が焦点にすること自体は禁止
 * ではない（共有グラフなので成立する）。
 */
@injectable()
export class GetIssuesFocusedOnEvent {
  constructor(@inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository) {}

  /**
   * 焦点がこの事象になっている Issue を返す。
   * @param eventId - 事象の ID。
   * @returns 該当する {@link Issue} の配列。無ければ空配列。
   */
  async execute(eventId: string): Promise<Issue[]> {
    const all = await this.issues.findAll();
    return all.filter((issue) => issue.focalEventId === eventId);
  }
}
