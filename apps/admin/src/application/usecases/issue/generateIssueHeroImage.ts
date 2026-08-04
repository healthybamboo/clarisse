import { ImageProvenance, type Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { ImageGeneratorRegistry } from "../../ports/imageGeneratorRegistry.ts";
import type { ImageStore } from "../../ports/imageStore.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { buildHeroImagePrompt } from "./heroImagePrompt.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";

/** 生成画像の拡張子（{@link ImageGenerator} の実装が返す MIME に合わせる）。 */
const EXTENSION = "png";

/**
 * 記事のヘッダー画像を AI に生成させて差し替えるユースケース。
 *
 * 見出しとリード文から指示文を組み立て（{@link buildHeroImagePrompt}）、生成した画像を公開ストレージ
 * （R2）へ置き、その URL を Issue に持たせる。**出所は必ず {@link ImageProvenance.AiGenerated} を付ける**
 * ——読者への表示義務があり、後から「これは AI 生成か」を判別する手段が他に無いため。
 *
 * 借りてきた画像のクレジットは差し替え時に消す（AI が描いた絵に他社のクレジットが残ってはいけない）。
 * 画像の出来映えは審査の対象外なので、ここでは品質を判定しない。
 */
@injectable()
export class GenerateIssueHeroImage {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.IMAGE_GENERATOR_REGISTRY) private readonly generators: ImageGeneratorRegistry,
    @inject(TOKENS.IMAGE_STORE) private readonly imageStore: ImageStore,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
  ) {}

  /**
   * 画像を生成できる状態か（生成器と保管先の両方が使えるか）を返す。
   *
   * 生成だけできても置き場が無ければ意味が無いので、両方を見る。呼び出し側はこれを見て画面の導線を
   * 出す/隠す、定期実行ならその段を飛ばす。
   *
   * **毎回引き直す**（起動時に 1 度だけ判定しない）。API キーは設定画面から登録・削除できるので、
   * 起動時の判定を固定すると「登録したのに導線が出ない」が起きる。
   * @returns 生成できるなら `true`。
   */
  async canGenerate(): Promise<boolean> {
    return this.imageStore.canStore() && (await this.generators.find()) !== null;
  }

  /**
   * 記事のヘッダー画像を生成して差し替える。
   * @param issueId - 対象の Issue ID。
   * @returns 更新後の {@link Issue}。
   * @throws {Error} 生成できない設定・Issue が存在しない・生成や保管に失敗した場合。
   * @throws {IssueValidationError} 更新後の Issue が不変条件を満たさない場合。
   */
  async execute(issueId: string): Promise<Issue> {
    const generator = await this.generators.find();
    if (generator === null || !this.imageStore.canStore()) {
      throw new Error(
        "画像を生成できません（OpenAI の API キー、または画像の保管先が未設定です）。" +
          "「AI 設定」で OpenAI のキーを登録してください。",
      );
    }
    const current = await this.repository.findById(issueId);
    if (!current) {
      throw new Error(`イシューが見つかりません（id: ${issueId}）。`);
    }

    const image = await generator.generate({
      prompt: buildHeroImagePrompt(current.title, current.lead),
    });
    const url = await this.imageStore.put({
      key: `hero/${issueId}/${this.ids.next()}.${EXTENSION}`,
      bytes: image.bytes,
      contentType: image.contentType,
    });

    const updated = this.inputMapper.map({
      ...this.commandMapper.map(current),
      heroImageUrl: url,
      // AI が描いた絵に借用元のクレジットが残ってはいけない。
      heroImageCredit: null,
      heroImageProvenance: ImageProvenance.AiGenerated,
    });
    if (!updated.isValid()) {
      throw new IssueValidationError(updated);
    }
    await this.repository.save(updated);
    return updated;
  }
}
