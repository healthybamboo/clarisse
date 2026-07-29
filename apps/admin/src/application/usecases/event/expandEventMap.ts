import {
  CausalLink,
  Confidence,
  Event,
  NodePosition,
  PublishStatus,
  Slug,
  Source,
  Weight,
} from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { IssueDraftGeneratorRegistry } from "../../ports/issueDraftGeneratorRegistry.ts";
import { resolveEffort } from "../aiSettings/aiEffort.ts";
import type { GetAiSettings } from "../aiSettings/getAiSettings.ts";
import { buildExpandContext } from "../issue/expandPromptContext.ts";
import { appendGeneratedBranch } from "../issue/generatedCausalTree.ts";
import type { CausalEdgeCommand, CausalNodeCommand } from "../issue/newIssueCommand.ts";
import { eventSlugFor, parentLinkIdFor } from "./eventGraphIds.ts";
import { EVENT_MAP_DEPTH } from "./eventMapCommand.ts";
import type { EventMapCommandMapper } from "./mapper/eventMapCommand.mapper.ts";

/** 焦点から見た広げる向き（原因側 or 未来側）。 */
export type ExpandMapDirection = NodePosition.Cause | NodePosition.Future;

/**
 * 事象を中心にした地図を、AI で原因/未来へ広げるユースケース（Issue を介さない）。
 *
 * イシュー編集の `ExpandEvent` と同じ生成器・同じ文脈（{@link buildExpandContext}）・同じ木の
 * 展開（{@link appendGeneratedBranch}）を使い、書き込み先だけが共有グラフ（events / causal_links）に
 * なる。生成した事象は下書きとして作られ、焦点直下にぶら下がる。
 */
@injectable()
export class ExpandEventMap {
  constructor(
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
    @inject(TOKENS.EVENT_MAP_COMMAND_MAPPER) private readonly mapper: EventMapCommandMapper,
    @inject(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY)
    private readonly registry: IssueDraftGeneratorRegistry,
    @inject(TOKENS.GET_AI_SETTINGS) private readonly settings: GetAiSettings,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  /**
   * 焦点事象を起点に、指定方向のノードを AI 生成して共有グラフへ足す。
   * @param focalEventId - 中心に据えている事象の ID。
   * @param direction - 広げる向き（原因 or 未来）。
   * @param count - 追加生成する最上位ノード数の目安。
   * @returns 追加した事象の件数。
   * @throws {Error} 焦点事象が無い、使える AI プロバイダが無い、生成に失敗した場合。
   */
  async execute(
    focalEventId: string,
    direction: ExpandMapDirection,
    count: number,
  ): Promise<number> {
    const graph = await this.graphs.findGraphAround(focalEventId, EVENT_MAP_DEPTH);
    const focalEvent = graph.findEvent(focalEventId);
    if (!focalEvent) {
      throw new Error(`事象が見つかりません（id: ${focalEventId}）。`);
    }
    const map = this.mapper.map(graph, focalEventId);
    const focal = map.nodes.find((node) => node.position === NodePosition.Focal);
    if (!focal) {
      throw new Error("焦点ノードがありません。");
    }

    const { effective } = await this.settings.execute();
    if (!effective) {
      throw new Error("使える AI プロバイダがありません（API キーが未設定です）。");
    }
    const generator = await this.registry.find(effective.provider);
    if (!generator) {
      throw new Error(`AI プロバイダを解決できません: ${effective.provider}`);
    }

    const draft = await generator.generate({
      model: effective.model,
      effort: resolveEffort(effective.provider, effective.model, effective.effort),
      topic: t(focalEvent.title, "en") || t(focalEvent.title, "ja"),
      context: buildExpandContext(map.nodes, focal),
      // 採用しない向きは 0 件にして無駄な生成を減らす。
      causeCount: direction === NodePosition.Cause ? count : 0,
      futureCount: direction === NodePosition.Future ? count : 0,
    });

    const nodes: CausalNodeCommand[] = [...map.nodes];
    const edges: CausalEdgeCommand[] = [...map.edges];
    const before = new Set(map.nodes.map((node) => node.id));
    appendGeneratedBranch(
      () => this.ids.next(),
      direction === NodePosition.Cause ? draft.causes : draft.futures,
      direction,
      focalEventId,
      nodes,
      edges,
    );

    const added = nodes.filter((node) => !before.has(node.id));
    for (const node of added) {
      await this.graphs.saveEvent(this.toEvent(node));
      await this.graphs.saveLink(this.toLink(node, edges));
    }
    return added.length;
  }

  /**
   * 生成されたノードを新しい下書き事象へ写す。
   * @param node - 生成されたノードコマンド。
   * @returns 保存する {@link Event}。
   */
  private toEvent(node: CausalNodeCommand): Event {
    return new Event({
      id: node.id,
      slug: Slug.of(eventSlugFor(node.id)),
      title: node.title,
      description: node.description,
      confidence: Confidence.of(node.confidence),
      label: node.label,
      status: PublishStatus.Draft,
      occurredAt: null,
      sources: (node.sources ?? []).map((source) => Source.of({ ...source })),
    });
  }

  /**
   * 生成されたノードを親へ結ぶリンクへ写す（原因は 事象→親、未来は 親→事象）。
   * @param node - 生成されたノードコマンド（`parentId` を持つ）。
   * @param edges - 生成で組み立てたエッジ（重みの取得に使う）。
   * @returns 保存する {@link CausalLink}。
   */
  private toLink(node: CausalNodeCommand, edges: readonly CausalEdgeCommand[]): CausalLink {
    const parentId = node.parentId as string;
    const [fromEventId, toEventId] =
      node.position === NodePosition.Cause ? [node.id, parentId] : [parentId, node.id];
    const weight = edges.find(
      (edge) => edge.fromNodeId === fromEventId && edge.toNodeId === toEventId,
    )?.weight;
    return new CausalLink({
      id: parentLinkIdFor(node.id),
      fromEventId,
      toEventId,
      weight: Weight.of(weight ?? 0.5),
      order: node.order,
    });
  }
}
