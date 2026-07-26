import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { OpinionMapPublisher } from "../../ports/opinionMapPublisher.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";

/**
 * 意見マップを削除するユースケース。
 *
 * 配信キャッシュ(D1)から取り下げてから編集元(MariaDB)を削除する（未 publish でも `unpublish` は
 * 冪等なので安全）。reader に残さないため D1 → 編集元 の順で消す。
 */
@injectable()
export class DeleteOpinionMap {
  constructor(
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly repository: OpinionMapRepository,
    @inject(TOKENS.OPINION_MAP_PUBLISHER) private readonly publisher: OpinionMapPublisher,
  ) {}

  /**
   * 意見マップ 1 件を削除する（D1 から除去 → 編集元から削除）。
   * @param id - 削除する意見マップの ID。
   */
  async execute(id: string): Promise<void> {
    await this.publisher.unpublish(id);
    await this.repository.delete(id);
  }
}
