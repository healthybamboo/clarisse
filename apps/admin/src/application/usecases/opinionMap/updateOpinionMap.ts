import { deriveBucket, OpinionAxis, OpinionMap, PositionValue, Stance } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";
import type { OpinionMapEditCommand } from "./opinionMapEditCommand.ts";
import { OpinionMapValidationError } from "./opinionMapValidationError.ts";

/**
 * 意見マップの詳細（論点・軸・各媒体の立場）を編集して保存するユースケース。
 *
 * 立場は「編集後の全件」を受け取り差し替える（削除は omit、追加は `id=null` で新規採番）。
 * `bucket` は位置から導出し、事象参照（`eventId`）と公開状態（`status`）は現状を持ち越す
 *（編集で公開状態は変えない）。保存前に {@link OpinionMap.isValid} で不変条件を検証する。
 */
@injectable()
export class UpdateOpinionMap {
  constructor(
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly repository: OpinionMapRepository,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  /**
   * 編集内容を反映して保存し、更新後の意見マップを返す。
   * @param command - interface 層で検証済みの編集コマンド（{@link OpinionMapEditCommand}）。
   * @returns 更新後の {@link OpinionMap}。
   * @throws {Error} 対象の意見マップが存在しない場合。
   * @throws {import("@clarisse/domain").InvalidPositionValueError} 位置が -1〜+1 の範囲外の場合。
   * @throws {OpinionMapValidationError} 更新後の意見マップが不変条件を満たさない場合。
   */
  async execute(command: OpinionMapEditCommand): Promise<OpinionMap> {
    const current = await this.repository.findById(command.id);
    if (!current) {
      throw new Error(`意見マップが見つかりません: ${command.id}`);
    }

    const stances = command.stances.map((s) => {
      const positionValue = PositionValue.of(s.positionValue);
      return new Stance({
        id: s.id ?? this.ids.next(),
        outletId: s.outletId,
        articleId: null,
        positionValue,
        bucket: deriveBucket(positionValue),
        oneLine: s.oneLine,
        sourceUrl: s.sourceUrl,
      });
    });

    const updated = new OpinionMap({
      id: current.id,
      eventId: current.eventId,
      question: command.question,
      axis: new OpinionAxis({ leftPole: command.leftPole, rightPole: command.rightPole }),
      stances,
      status: current.status,
    });
    if (!updated.isValid()) {
      throw new OpinionMapValidationError(updated);
    }
    await this.repository.save(updated);
    return updated;
  }
}
