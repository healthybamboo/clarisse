import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { ImageStore } from "../../ports/imageStore.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { HeroImageValidationError } from "./heroImageValidationError.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";

/** 受け付ける画像 MIME と拡張子の対応（許可リスト）。 */
const ALLOWED_TYPES: Readonly<Record<string, string>> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

/** 受け付ける最大バイト数（5 MiB）。 */
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * 入稿された画像 1 枚（interface 層がリクエストから取り出して渡す）。
 * @property bytes - 画像のバイト列。
 * @property contentType - MIME タイプ。
 */
export interface HeroImageInput {
  bytes: Uint8Array;
  contentType: string;
}

/**
 * Issue のヒーロー画像を差し替える／外すユースケース。
 *
 * 差し替えは、画像を公開ストレージ（R2）へ置いて得た公開 URL を Issue に持たせて保存する。
 * Issue はメタ編集の「現在→コマンド→差し替え」往復で heroImageUrl を持ち越すので、ここでは
 * URL だけを差し替える。publish するとその URL が D1（`p_topic`/`v_topic_card`）へ写り reader が表示する。
 */
@injectable()
export class SetIssueHeroImage {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.IMAGE_STORE) private readonly imageStore: ImageStore,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
  ) {}

  /**
   * 画像を保管して Issue のヒーロー画像 URL を差し替える。
   * @param issueId - 対象の Issue ID。
   * @param image - 入稿された画像（{@link HeroImageInput}）。
   * @returns 更新後の {@link Issue}。
   * @throws {HeroImageValidationError} 画像の種別が非対応・サイズ超過の場合。
   * @throws {IssueValidationError} 更新後の Issue が不変条件を満たさない場合。
   * @throws {Error} 対象の Issue が存在しない、または保管に失敗した場合。
   */
  async upload(issueId: string, image: HeroImageInput): Promise<Issue> {
    const ext = ALLOWED_TYPES[image.contentType];
    if (!ext) {
      throw new HeroImageValidationError(
        `対応していない画像形式です（${Object.keys(ALLOWED_TYPES).join(" / ")} のみ）。`,
      );
    }
    if (image.bytes.byteLength === 0 || image.bytes.byteLength > MAX_BYTES) {
      throw new HeroImageValidationError(
        `画像は 1 バイト以上 ${MAX_BYTES / (1024 * 1024)} MiB 以下にしてください。`,
      );
    }
    const current = await this.requireIssue(issueId);
    const key = `hero/${issueId}/${this.ids.next()}.${ext}`;
    const url = await this.imageStore.put({
      key,
      bytes: image.bytes,
      contentType: image.contentType,
    });
    return this.save(current, url);
  }

  /**
   * ヒーロー画像を外す（URL を `null` にする）。保管済みオブジェクトは残す（参照を切るだけ）。
   * @param issueId - 対象の Issue ID。
   * @returns 更新後の {@link Issue}。
   * @throws {Error} 対象の Issue が存在しない場合。
   */
  async remove(issueId: string): Promise<Issue> {
    return this.save(await this.requireIssue(issueId), null);
  }

  /**
   * Issue の heroImageUrl だけを差し替えて保存する（他のフィールドは往復で持ち越す）。
   * @param current - 現在の {@link Issue}。
   * @param heroImageUrl - 新しい公開 URL。外すなら `null`。
   * @returns 保存した {@link Issue}。
   * @throws {IssueValidationError} 更新後の Issue が不変条件を満たさない場合。
   */
  private async save(current: Issue, heroImageUrl: string | null): Promise<Issue> {
    // 自前で入稿した画像に他社のクレジットが残ってはいけないので、差し替え・取り外しで必ず消す。
    // 出所も同じ理由で消す——AI 生成画像を手入稿で差し替えたのに「AI生成画像」と出続けるのは嘘になる。
    const updated = this.inputMapper.map({
      ...this.commandMapper.map(current),
      heroImageUrl,
      heroImageCredit: null,
      heroImageProvenance: null,
    });
    if (!updated.isValid()) {
      throw new IssueValidationError(updated);
    }
    await this.repository.save(updated);
    return updated;
  }

  /**
   * Issue を取得し、無ければ例外にする。
   * @param issueId - 対象の Issue ID。
   * @returns 取得した {@link Issue}。
   * @throws {Error} 存在しない場合。
   */
  private async requireIssue(issueId: string): Promise<Issue> {
    const issue = await this.repository.findById(issueId);
    if (!issue) {
      throw new Error(`issue not found: ${issueId}`);
    }
    return issue;
  }
}
