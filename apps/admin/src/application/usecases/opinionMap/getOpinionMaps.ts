import type { OpinionMap } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";

/**
 * トピックに紐づく意見マップ一覧を取得するユースケース（生成/publish 画面の表示に使う）。
 */
@injectable()
export class GetOpinionMaps {
  constructor(
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly repository: OpinionMapRepository,
  ) {}

  /**
   * トピックに紐づく意見マップをすべて取得する。
   * @param topicId - 対象トピック（Issue）の ID。
   * @returns 意見マップの配列。1 件も無ければ空配列。
   */
  async execute(topicId: string): Promise<OpinionMap[]> {
    return this.repository.findByTopic(topicId);
  }
}
