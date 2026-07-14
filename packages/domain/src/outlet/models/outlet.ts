import type { I18nText } from "@clarisse/i18n";
import { EntityBase } from "../../kernel";
import type { PublishStatus, Slug } from "../../valueObject";
import { MediaType } from "./mediaType";

/**
 * 報道ソース（媒体）。例: くらし新報。
 *
 * Stance / Article から参照される共有マスタ。参照される前に公開されている必要がある
 * （公開の閉包）。媒体ロスターは配信国ごとにスコープされうる（{@link Region} 参照）。
 */
export class Outlet extends EntityBase {
  /** URL 用の一意な {@link Slug}。 */
  readonly slug: Slug;
  /** 表示名（{@link I18nText}）。 */
  readonly name: I18nText;
  /** 媒体の種別（{@link MediaType}）。 */
  readonly type: MediaType;
  /** 公開状態（{@link PublishStatus}）。 */
  readonly status: PublishStatus;

  /**
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID（UUID 文字列）。
   * @param params.slug - URL 用の {@link Slug}。
   * @param params.name - 表示名（{@link I18nText}）。
   * @param params.type - 媒体の種別（{@link MediaType}）。
   * @param params.status - 公開状態（{@link PublishStatus}）。
   */
  constructor(params: {
    id: string;
    slug: Slug;
    name: I18nText;
    type: MediaType;
    status: PublishStatus;
  }) {
    super(params.id);
    this.slug = params.slug;
    this.name = params.name;
    this.type = params.type;
    this.status = params.status;
  }

  /**
   * slug の妥当性（再帰）と、表示名（EN）の非空・種別が既知の値かを判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return (
      this.slug.isValid() && this.name.en.length > 0 && Object.values(MediaType).includes(this.type)
    );
  }
}
