import type { Event } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";

/** 検索結果の最大件数（エディタのリンク候補一覧）。 */
const SEARCH_LIMIT = 20;

/**
 * 既存事象を見出し・slug で検索するユースケース（エディタで既存事象をリンクする候補提示）。
 */
@injectable()
export class SearchEvents {
  constructor(
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
  ) {}

  /**
   * 検索語に一致する事象を返す。
   * @param query - 検索語。空なら直近の事象。
   * @returns 一致した {@link Event} 配列（最大 {@link SEARCH_LIMIT} 件）。
   */
  async execute(query: string): Promise<Event[]> {
    return this.graphs.searchEvents(query, SEARCH_LIMIT);
  }
}
