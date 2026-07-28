import {
  CausalLink,
  Confidence,
  Event,
  EventGraph,
  NodePosition,
  PublishStatus,
  Slug,
  Source,
  Weight,
} from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";
import type { CausalNodeCommand } from "../issue/newIssueCommand.ts";
import { eventSlugFor, parentLinkIdFor } from "./eventGraphIds.ts";
import { EventGraphValidationError } from "./eventGraphValidationError.ts";
import { EVENT_MAP_DEPTH } from "./eventMapCommand.ts";
import type { EventMapCommandMapper } from "./mapper/eventMapCommand.mapper.ts";

/** 親へ結ぶリンクを新しく張るときの既定の強さ（後でインスペクタのエッジ欄で調整できる）。 */
const DEFAULT_WEIGHT = 0.5;

/**
 * 事象を中心にした地図のノードを 1 件 upsert するユースケース（Issue を介さない）。
 *
 * ノードは**共有の事象そのもの**なので、保存は `events` の upsert ＋「親へ結ぶリンク」の upsert に
 * なる。既存事象を編集するときは slug・公開状態・発生時刻を引き継ぎ（共有グラフを壊さない）、
 * 新規なら下書きとして作る。親を指定しないノードは焦点にぶら下げる。保存前に
 * `EventGraph.isValid()` で構造の不変条件（自己ループ・重複・循環）を検証する。
 */
@injectable()
export class SaveEventNode {
  constructor(
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
    @inject(TOKENS.EVENT_MAP_COMMAND_MAPPER) private readonly mapper: EventMapCommandMapper,
  ) {}

  /**
   * ノードを upsert して保存する。
   * @param focalEventId - 中心に据えている事象の ID。
   * @param node - 検証済みのノードコマンド（{@link CausalNodeCommand}）。
   * @returns なし。
   * @throws {Error} 焦点事象が存在しない場合。
   * @throws {EventGraphValidationError} 保存後のグラフが不変条件を満たさない場合。
   */
  async execute(focalEventId: string, node: CausalNodeCommand): Promise<void> {
    const graph = await this.graphs.findGraphAround(focalEventId, EVENT_MAP_DEPTH);
    if (!graph.findEvent(focalEventId)) {
      throw new Error(`事象が見つかりません（id: ${focalEventId}）。`);
    }

    const existing = graph.findEvent(node.id) ?? (await this.graphs.findEvent(node.id));
    const event = new Event({
      id: node.id,
      slug: existing?.slug ?? Slug.of(eventSlugFor(node.id)),
      title: node.title,
      description: node.description,
      confidence: Confidence.of(node.confidence),
      label: node.label,
      // 共有事象の公開状態・発生時刻は編集画面が持たないので、既存値を引き継ぐ（新規は下書き）。
      status: existing?.status ?? PublishStatus.Draft,
      occurredAt: existing?.occurredAt ?? null,
      sources: (node.sources ?? []).map((source) => Source.of({ ...source })),
    });

    const link = this.parentLink(graph, node, focalEventId);
    const stale = this.staleParentLinks(graph, node, focalEventId, link?.id ?? null);
    const staleIds = new Set(stale.map((candidate) => candidate.id));

    const nextEvents = [...graph.events.filter((e) => e.id !== event.id), event];
    const nextLinks = [
      ...graph.links.filter((l) => l.id !== link?.id && !staleIds.has(l.id)),
      ...(link ? [link] : []),
    ];
    const next = new EventGraph({ events: nextEvents, links: nextLinks });
    if (!next.isValid()) {
      throw new EventGraphValidationError(next);
    }

    await this.graphs.saveEvent(event);
    if (link) await this.graphs.saveLink(link);
    for (const removed of stale) {
      await this.graphs.deleteLink(removed.id);
    }
  }

  /**
   * ノードを親（指定が無ければ焦点）へ結ぶリンクを組み立てる。
   *
   * 原因は 事象→親、未来は 親→事象。重み・表示順は既存リンクがあれば据え置く
   * （インスペクタのノードフォームは重みを持たないため）。
   * @param graph - 焦点まわりの現在のグラフ。
   * @param node - 保存するノード。
   * @param focalEventId - 焦点事象の ID。
   * @returns 張る {@link CausalLink}。焦点ノード自身なら `null`。
   */
  private parentLink(
    graph: EventGraph,
    node: CausalNodeCommand,
    focalEventId: string,
  ): CausalLink | null {
    if (node.position === NodePosition.Focal || node.id === focalEventId) return null;
    const parentId = node.parentId ?? focalEventId;
    const [fromEventId, toEventId] =
      node.position === NodePosition.Cause ? [node.id, parentId] : [parentId, node.id];
    const id = parentLinkIdFor(node.id);
    const previous = graph.links.find((link) => link.id === id);
    const order = previous?.order ?? this.nextOrder(graph, node.position, parentId);
    return new CausalLink({
      id,
      fromEventId,
      toEventId,
      weight: Weight.of(previous?.weight.value ?? DEFAULT_WEIGHT),
      order,
    });
  }

  /**
   * 親を付け替えたときに残る「前の親へのリンク」を集める（重複した親を作らない）。
   * @param graph - 焦点まわりの現在のグラフ。
   * @param node - 保存するノード。
   * @param focalEventId - 焦点事象の ID。
   * @param keepId - 今回張るリンクの ID（これは外さない）。
   * @returns 外すべきリンク。無ければ空配列。
   */
  private staleParentLinks(
    graph: EventGraph,
    node: CausalNodeCommand,
    focalEventId: string,
    keepId: string | null,
  ): CausalLink[] {
    if (keepId === null) return [];
    const currentParentId =
      this.mapper.map(graph, focalEventId).nodes.find((n) => n.id === node.id)?.parentId ?? null;
    const nextParentId = node.parentId ?? focalEventId;
    if (currentParentId === null || currentParentId === nextParentId) return [];
    return graph.links.filter(
      (link) =>
        link.id !== keepId &&
        ((link.fromEventId === node.id && link.toEventId === currentParentId) ||
          (link.fromEventId === currentParentId && link.toEventId === node.id)),
    );
  }

  /**
   * 同じ親から伸びる既存リンク数を表示順として採る。
   * @param graph - 焦点まわりの現在のグラフ。
   * @param position - 焦点から見た位置づけ。
   * @param parentId - 親事象の ID。
   * @returns 付与する表示順。
   */
  private nextOrder(graph: EventGraph, position: NodePosition, parentId: string): number {
    return graph.links.filter((link) =>
      position === NodePosition.Cause ? link.toEventId === parentId : link.fromEventId === parentId,
    ).length;
  }
}
