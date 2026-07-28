import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import { type DeliveryStatus, resolveDeliveryStatus } from "../../delivery/deliveryStatus.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";

/**
 * Issue 1 件の配信状態を取得するユースケース（エディタのバッジ表示用）。
 */
@injectable()
export class GetIssueDeliveryStatus {
  constructor(@inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository) {}

  /**
   * Issue 1 件の配信状態を返す。
   * @param id - 対象の Issue ID。
   * @returns 該当する {@link DeliveryStatus}。Issue が存在しなければ `null`。
   */
  async execute(id: string): Promise<DeliveryStatus | null> {
    const record = await this.issues.findDeliveryRecord(id);
    return record === null ? null : resolveDeliveryStatus(record);
  }
}
