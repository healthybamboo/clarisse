import { AdCreative, AdSlot } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { AdSlotPublisher } from "../../ports/adSlotPublisher.ts";
import type { AdSlotRepository } from "../../ports/adSlotRepository.ts";
import type { AdSlotCommand } from "./adSlotCommand.ts";
import { AdSlotValidationError } from "./adSlotValidationError.ts";

/**
 * 広告枠の設定を保存し、そのまま配信へ反映するユースケース。
 *
 * **保存と配信を分けない。** 枠は「いま何を出すか」の設定で、記事のような下書き状態を持たない。
 * 保存したのに配信されていない状態を作ると、画面の表示と実際に出ている広告が食い違う。
 */
@injectable()
export class UpdateAdSlot {
  constructor(
    @inject(TOKENS.AD_SLOT_REPOSITORY) private readonly repository: AdSlotRepository,
    @inject(TOKENS.AD_SLOT_PUBLISHER) private readonly publisher: AdSlotPublisher,
  ) {}

  /**
   * 枠設定を保存して配信する。
   * @param command - 検証済みの入力（{@link AdSlotCommand}）。
   * @returns 保存した {@link AdSlot}。
   * @throws {AdSlotValidationError} 直販なのに素材が揃っていない場合。
   */
  async execute(command: AdSlotCommand): Promise<AdSlot> {
    const slot = new AdSlot({
      key: command.key,
      mode: command.mode,
      creative: this.creativeOf(command),
      note: command.note,
    });
    if (!slot.isValid()) {
      throw new AdSlotValidationError(slot);
    }
    await this.repository.save(slot);
    await this.publisher.publish(slot);
    return slot;
  }

  /**
   * 入力から素材を組み立てる。
   *
   * **直販以外でも入力があれば保持する**（編集元では消さない）。また直販に戻すときに打ち直させない。
   * @param command - 入力。
   * @returns 素材。入力が空なら `null`。
   */
  private creativeOf(command: AdSlotCommand): AdCreative | null {
    const filled = command.imageUrl || command.linkUrl || command.advertiser || command.alt;
    if (!filled) return null;
    return new AdCreative({
      imageUrl: command.imageUrl,
      linkUrl: command.linkUrl,
      advertiser: command.advertiser,
      alt: command.alt,
    });
  }
}
