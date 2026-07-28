import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import { type DeliveryStatus, resolveDeliveryStatus } from "../../delivery/deliveryStatus.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";

/**
 * 意見マップ 1 件の配信状態を取得するユースケース（意見マップタブ・詳細のバッジ表示用）。
 */
@injectable()
export class GetOpinionMapDeliveryStatus {
  constructor(
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly repository: OpinionMapRepository,
  ) {}

  /**
   * 意見マップ 1 件の配信状態を返す。
   * @param id - 対象の意見マップ ID。
   * @returns 該当する {@link DeliveryStatus}。意見マップが存在しなければ `null`。
   */
  async execute(id: string): Promise<DeliveryStatus | null> {
    const record = await this.repository.findDeliveryRecord(id);
    return record === null ? null : resolveDeliveryStatus(record);
  }
}
