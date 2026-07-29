import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { GenerationJob } from "../../jobs/generationJob.ts";
import type { GenerationJobItem } from "../../jobs/generationJobItem.ts";
import type { GenerationJobRepository } from "../../ports/generationJobRepository.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";

/**
 * ジョブ詳細に出す成果物 1 件（記録＋いまの記事の見え方）。
 * @property item - 生成時に残した記録（{@link GenerationJobItem}）。
 * @property title - いまの記事タイトル（日本語）。記事が消えている・作れなかったなら `null`。
 * @property slug - いまの記事 slug。記事が消えている・作れなかったなら `null`。
 */
export interface GenerationJobDetailItem {
  item: GenerationJobItem;
  title: string | null;
  slug: string | null;
}

/**
 * ジョブ詳細の表示に必要な一式。
 * @property job - 対象のジョブ。
 * @property items - そのジョブが作った成果物（処理順）。
 */
export interface GenerationJobDetail {
  job: GenerationJob;
  items: GenerationJobDetailItem[];
}

/**
 * ジョブ 1 件と、そのジョブが作った記事の一覧を取るユースケース（詳細画面用）。
 *
 * 記録に残っているのは生成時点の主題と ID だけなので、**記事の見出しは毎回引き直す**
 * （生成後に編集されていれば、いまの見出しを出したい）。記録側の `issueId` は外部キーにしていないため、
 * 記事が削除されていれば見出しは `null` になり、画面は「削除済み」として扱える。
 */
@injectable()
export class GetGenerationJobDetail {
  constructor(
    @inject(TOKENS.GENERATION_JOB_REPOSITORY)
    private readonly repository: GenerationJobRepository,
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository,
  ) {}

  /**
   * ジョブと成果物を取る。
   * @param jobId - 対象のジョブ ID。
   * @returns ジョブ詳細（{@link GenerationJobDetail}）。ジョブが無ければ `null`。
   */
  async execute(jobId: string): Promise<GenerationJobDetail | null> {
    const job = await this.repository.findById(jobId);
    if (!job) return null;

    const items = await this.repository.findItems(jobId);
    // 記事は 1 件ずつ引かずまとめて索く（1 ジョブで数十本あるため）。
    const issues = new Map((await this.issues.findAll()).map((issue) => [issue.id, issue]));

    return {
      job,
      items: items.map((item) => {
        const issue = item.issueId === null ? undefined : issues.get(item.issueId);
        return {
          item,
          title: issue ? t(issue.title, "ja") : null,
          slug: issue ? issue.slug.value : null,
        };
      }),
    };
  }
}
