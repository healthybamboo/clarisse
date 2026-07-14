import type { I18nText } from "@clarisse/i18n";
import { EntityBase } from "../../kernel";
import type { PublishStatus, Slug } from "../../valueObject";

/**
 * 記事カテゴリ（経済 / 海外 / テクノロジー 等）。
 *
 * Topic(=Issue) から参照される共有マスタ。参照される前に公開されている必要がある
 * （公開の閉包 → 配信キャッシュには公開済みの行だけが写る）。
 */
export class Category extends EntityBase {
  /** URL 用の一意な {@link Slug}。 */
  readonly slug: Slug;
  /** 表示名（{@link I18nText}）。 */
  readonly name: I18nText;
  /** テーマのカラートークン名（配色の唯一の定義はテーマ側）。 */
  readonly colorToken: string;
  /** 公開状態（{@link PublishStatus}）。 */
  readonly status: PublishStatus;

  /**
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID（UUID 文字列）。
   * @param params.slug - URL 用の {@link Slug}。
   * @param params.name - 表示名（{@link I18nText}）。
   * @param params.colorToken - カラートークン名。
   * @param params.status - 公開状態（{@link PublishStatus}）。
   */
  constructor(params: {
    id: string;
    slug: Slug;
    name: I18nText;
    colorToken: string;
    status: PublishStatus;
  }) {
    super(params.id);
    this.slug = params.slug;
    this.name = params.name;
    this.colorToken = params.colorToken;
    this.status = params.status;
  }

  /**
   * slug の妥当性（再帰）と、表示名（EN）・カラートークンの非空を判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return this.slug.isValid() && this.name.en.length > 0 && this.colorToken.length > 0;
  }
}
