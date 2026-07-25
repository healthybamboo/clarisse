import { PublishStatus } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { PublishIssues } from "./publishIssues.ts";

/**
 * 一括再 publish の結果。
 * @property published - 反映に成功した Issue の ID。
 * @property failed - 反映に失敗した Issue と理由（1 件失敗しても他は続行する）。
 */
export interface RepublishResult {
  published: string[];
  failed: { issueId: string; reason: string }[];
}

/**
 * 公開済みの Issue をすべて配信キャッシュ(D1) へ再 publish するユースケース。
 *
 * 配信キャッシュは再生成可能なので、投影の形を変えたとき（例: 事象グラフへの反転で
 * `v_event_branch` を導入したとき）は全件を作り直す必要がある。1 件の失敗で全体を止めず、
 * 成功と失敗を集計して返す（編集者が原因を特定できるようにする）。
 */
@injectable()
export class RepublishIssues {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository,
    @inject(PublishIssues) private readonly publish: PublishIssues,
  ) {}

  /**
   * 公開済みの Issue をすべて再 publish する。
   * @returns 成功した ID と、失敗した ID・理由（{@link RepublishResult}）。
   */
  async execute(): Promise<RepublishResult> {
    const all = await this.issues.findAll();
    const targets = all.filter((issue) => issue.status === PublishStatus.Published);
    const result: RepublishResult = { published: [], failed: [] };

    for (const issue of targets) {
      try {
        await this.publish.execute(issue.id);
        result.published.push(issue.id);
      } catch (error) {
        result.failed.push({
          issueId: issue.id,
          reason: error instanceof Error ? error.message : String(error),
        });
      }
    }
    return result;
  }
}
