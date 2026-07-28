import { EventGraph, type Issue, PublishStatus } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { CategoryRepository } from "../../ports/categoryRepository.ts";
import type { Clock } from "../../ports/clock.ts";
import type { EventGraphPublisher } from "../../ports/eventGraphPublisher.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";
import type { IssuePublisher } from "../../ports/issuePublisher.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import { PublishClosureError } from "./publishClosureError.ts";

/** 焦点から展開する深さ（配信キャッシュに載せる枝の上限）。 */
const GRAPH_DEPTH = 3;

/**
 * Issue を配信キャッシュ(D1) へ公開するユースケース。
 *
 * 編集元から Issue を読み、ドメイン不変条件と**公開の閉包**（参照する Category が公開済み）を検証してから
 * 写像する。写像は冪等（同じ状態を二度公開しても同結果）。公開状態への遷移自体は事前に UpdateIssue で
 * 行う想定（本ユースケースは公開済み Issue の D1 反映を担う）。意見マップ/記事の投影は後続（MVP 対象外）。
 *
 * D1 への反映が成功したら**最終適用日時を記録**する（編集後に再配信していない Issue を admin の
 * 一覧・詳細で「未適用」と示せるようにする）。他の publish 経路（一発公開・一括再配信）は本
 * ユースケースへ委譲するので、記録はここ 1 箇所で済む。
 */
@injectable()
export class PublishIssues {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository,
    @inject(TOKENS.CATEGORY_REPOSITORY) private readonly categories: CategoryRepository,
    @inject(TOKENS.ISSUE_PUBLISHER) private readonly publisher: IssuePublisher,
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
    @inject(TOKENS.EVENT_GRAPH_PUBLISHER) private readonly graphPublisher: EventGraphPublisher,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * Issue を D1 へ公開する。
   * @param issueId - 公開する Issue の ID。
   * @throws {Error} Issue が存在しない、または公開状態でない場合。メッセージは編集者がそのまま
   *   次に取るべき操作（メタタブで公開状態を変える等）を読めるように日本語で書く。
   * @throws {IssueValidationError} ドメイン不変条件を満たさない場合。
   * @throws {PublishClosureError} 参照する Category が未公開（閉包違反）の場合。
   */
  async execute(issueId: string): Promise<void> {
    const issue = await this.issues.findById(issueId);
    if (!issue) {
      throw new Error(`イシューが見つかりません（id: ${issueId}）。`);
    }
    if (issue.status !== PublishStatus.Published) {
      throw new Error(
        "公開状態が「公開」ではないため配信できません。" +
          "エディタの「メタ」タブで公開状態を「公開」にして保存してから、もう一度配信してください。",
      );
    }
    if (!issue.isValid()) {
      throw new IssueValidationError(issue);
    }

    const category = await this.categories.findById(issue.categoryId);
    if (!category) {
      throw new PublishClosureError([
        `参照しているカテゴリが見つかりません（id: ${issue.categoryId}）。`,
      ]);
    }
    if (category.status !== PublishStatus.Published) {
      throw new PublishClosureError([
        `参照しているカテゴリ「${category.slug.value}」が未公開です。` +
          "先にカテゴリを公開してから、もう一度配信してください。",
      ]);
    }

    // 焦点近傍グラフは 1 度だけ取得し、トピック（トップカードの代表確率）と事象グラフの両方に使う。
    const graph =
      issue.focalEventId !== null
        ? await this.graphs.findGraphAround(issue.focalEventId, GRAPH_DEPTH)
        : new EventGraph({ events: [], links: [] });

    await this.publisher.publish(issue, category, graph);
    if (issue.focalEventId !== null) {
      await this.graphPublisher.publish(issue.focalEventId, graph, GRAPH_DEPTH);
    }
    // すべての publish 経路はここを通るので、最終適用日時の記録もここに 1 箇所だけ置く
    // （D1 への反映が成功したときだけ「適用済み」になる）。
    await this.issues.markPublished(issueId, this.clock.nowIso());
  }
}
