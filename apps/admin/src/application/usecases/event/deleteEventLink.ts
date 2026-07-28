import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";
import { EVENT_MAP_DEPTH } from "./eventMapCommand.ts";

/**
 * 事象を中心にした地図のエッジ（＝因果リンク）を 1 本外すユースケース（Issue を介さない）。
 *
 * 事象（節）は消さない。線だけを外す。
 */
@injectable()
export class DeleteEventLink {
  constructor(
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
  ) {}

  /**
   * エッジを削除する。
   * @param focalEventId - 中心に据えている事象の ID。
   * @param linkId - 外すリンクの ID。
   * @returns なし。
   * @throws {Error} この地図にないリンクを指定した場合。
   */
  async execute(focalEventId: string, linkId: string): Promise<void> {
    const graph = await this.graphs.findGraphAround(focalEventId, EVENT_MAP_DEPTH);
    if (!graph.links.some((link) => link.id === linkId)) {
      throw new Error(`この地図にエッジがありません（id: ${linkId}）。`);
    }
    await this.graphs.deleteLink(linkId);
  }
}
