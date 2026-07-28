import type { Event } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";
import { EVENT_MAP_DEPTH, type EventMapCommand } from "./eventMapCommand.ts";
import type { EventMapCommandMapper } from "./mapper/eventMapCommand.mapper.ts";

/**
 * 事象を中心にした編集画面が読む 1 画面ぶんの情報。
 * @property focal - 中心に据えた {@link Event}。
 * @property map - 焦点まわりの編集用の地図（{@link EventMapCommand}）。
 */
export interface EventMapView {
  focal: Event;
  map: EventMapCommand;
}

/**
 * ある事象を中心に、共有グラフの近傍を編集用の地図として取得するユースケース。
 *
 * Issue（器）は介在しない。事象とリンクは issue から独立した共有グラフなので、焦点を差し替えれば
 * 同じ地図を別の中心から見られる（設計: design/EVENT_GRAPH.md）。
 */
@injectable()
export class GetEventMap {
  constructor(
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
    @inject(TOKENS.EVENT_MAP_COMMAND_MAPPER) private readonly mapper: EventMapCommandMapper,
  ) {}

  /**
   * 焦点事象とその近傍の地図を返す。
   * @param eventId - 中心に据える事象の ID。
   * @returns 焦点と地図（{@link EventMapView}）。事象が存在しなければ `null`。
   */
  async execute(eventId: string): Promise<EventMapView | null> {
    const graph = await this.graphs.findGraphAround(eventId, EVENT_MAP_DEPTH);
    const focal = graph.findEvent(eventId);
    if (!focal) return null;
    return { focal, map: this.mapper.map(graph, eventId) };
  }
}
