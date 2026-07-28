import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import { type DeliveryStatus, resolveDeliveryStatus } from "../../delivery/deliveryStatus.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";

/**
 * すべての Issue の配信状態を取得するユースケース（一覧のバッジ表示用）。
 *
 * 一覧は 1 画面で数十件を描くので、件数ぶんの問い合わせを避けて全件を 1 度に読む。
 */
@injectable()
export class GetIssueDeliveryStatuses {
  constructor(@inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository) {}

  /**
   * すべての Issue の配信状態を ID 引きの Map で返す。
   * @returns Issue ID → {@link DeliveryStatus} の Map。1 件も無ければ空の Map。
   */
  async execute(): Promise<Map<string, DeliveryStatus>> {
    const records = await this.issues.findDeliveryRecords();
    return new Map(records.map((record) => [record.id, resolveDeliveryStatus(record)]));
  }
}
