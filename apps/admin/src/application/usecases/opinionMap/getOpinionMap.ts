import type { OpinionMap } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";

/**
 * 意見マップを ID で 1 件取得するユースケース（詳細/編集ページのプリフィル用）。
 */
@injectable()
export class GetOpinionMap {
  constructor(
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly repository: OpinionMapRepository,
  ) {}

  /**
   * 意見マップを 1 件取得する。
   * @param id - 取得する意見マップの ID。
   * @returns 見つかれば {@link OpinionMap}、無ければ `null`。
   */
  async execute(id: string): Promise<OpinionMap | null> {
    return this.repository.findById(id);
  }
}
