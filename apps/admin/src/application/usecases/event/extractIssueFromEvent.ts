import { CausalMap, CausalNode, Issue, NodePosition, PublishStatus, Slug } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "../issue/issueValidationError.ts";
import type { ExtractIssueCommand } from "./extractIssueCommand.ts";
import { deriveIssueSlug, uniqueIssueSlug } from "./issueSlugFromEvent.ts";

/**
 * 事象を焦点に据えた Issue（下書き）を起こすユースケース ＝「issue として抜き出す」。
 *
 * 事象・リンクは issue から独立した共有グラフなので、抜き出しは**器を用意するだけ**で、地図を
 * コピーも移動もしない（設計: design/EVENT_GRAPH.md）。作った issue は `focalEventId` にその事象を
 * 指すので、開いた時点で元の地図がそのまま見える＝**抜き出しても元のマップと繋がったまま**。
 * 見出し・リード・slug は事象から導き、公開状態は下書き（reader のトップには出ない）。
 */
@injectable()
export class ExtractIssueFromEvent {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository,
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
  ) {}

  /**
   * 事象から下書きの Issue を作って保存し、作成した Issue を返す。
   * @param command - 検証済みの抜き出しコマンド（{@link ExtractIssueCommand}）。
   * @returns 作成した {@link Issue}（下書き）。
   * @throws {Error} 事象が存在しない、または同じ ID の Issue が既にある場合。
   * @throws {IssueValidationError} 作った Issue がドメイン不変条件を満たさない場合。
   */
  async execute(command: ExtractIssueCommand): Promise<Issue> {
    const event = await this.graphs.findEvent(command.eventId);
    if (!event) {
      throw new Error(`事象が見つかりません（id: ${command.eventId}）。`);
    }
    if (await this.issues.findById(command.issueId)) {
      throw new Error(`イシューが既に存在します（id: ${command.issueId}）。`);
    }

    const taken = (await this.issues.findAll()).map((issue) => issue.slug.value);
    const slug = uniqueIssueSlug(deriveIssueSlug(event.title, event.id), taken);
    const issue = new Issue({
      id: command.issueId,
      slug: Slug.of(slug),
      categoryId: command.categoryId,
      focalEventId: event.id,
      title: { ...event.title },
      lead: { ...event.description },
      status: PublishStatus.Draft,
      publishedAt: null,
      heroImageUrl: null,
      // 焦点ノードだけを持つ地図を添える（原因/未来は共有グラフから復元されるので写さない）。
      causalMap: new CausalMap({
        nodes: [
          new CausalNode({
            id: event.id,
            position: NodePosition.Focal,
            title: event.title,
            description: event.description,
            confidence: event.confidence,
            label: event.label,
            parentId: null,
            order: 0,
            sources: event.sources,
          }),
        ],
        edges: [],
      }),
    });
    if (!issue.isValid()) {
      throw new IssueValidationError(issue);
    }

    await this.issues.save(issue);
    // Issue の保存は焦点ノードを事象として upsert し直す（slug は ID から、公開状態は issue の状態）。
    // 共有事象を書き換えないよう、元の事象で上書きし直して現状復帰する。
    await this.graphs.saveEvent(event);
    return issue;
  }
}
