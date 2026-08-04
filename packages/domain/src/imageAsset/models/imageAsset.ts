import { InvalidImageAssetError } from "../../errors";
import { EntityBase } from "../../kernel";
import { ImageProvenance } from "../../valueObject";
import type { ImageProperties } from "./imageProperties";

/**
 * 画像ライブラリの 1 枚。
 *
 * 記事ごとに画像を作るのではなく、**貯めた画像から選ぶ**ための資産。都度生成は高くつくうえ、
 * 記事生成の途中に外部の画像生成を挟むと失敗の芽が増える。
 *
 * `provenance` と表示義務を**必ず一緒に持つ**のがこの型の要点。出所が分からない画像は載せられないし、
 * AI 生成画像は読者に明示する必要があるので、URL だけを持つ設計にはしない。
 * @property id - 一意な ID。
 * @property url - 公開 URL（R2）。
 * @property provenance - 出所（{@link ImageProvenance}）。
 * @property licenseName - ライセンス名（例 `CC BY 4.0`）。不要・不明なら `null`。
 * @property creditRequired - 読者向けにクレジット表示が要るか。**出所の種類だけでは決まらない**
 *   （フリー素材でもライセンスによって義務が変わる）ので、登録時に明示して持つ。
 * @property creditText - 表示するクレジット文言。要らないなら `null`。
 * @property properties - 検索用のプロパティ（{@link ImageProperties}）。
 */
export class ImageAsset extends EntityBase {
  readonly url: string;
  readonly provenance: ImageProvenance;
  readonly licenseName: string | null;
  readonly creditRequired: boolean;
  readonly creditText: string | null;
  readonly properties: ImageProperties;

  /**
   * 検証せずに包む。妥当性は {@link isValid} で確認する。
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID。
   * @param params.url - 公開 URL（http/https）。
   * @param params.provenance - 出所。
   * @param params.licenseName - ライセンス名。無ければ `null`。
   * @param params.creditRequired - クレジット表示が要るなら `true`。
   * @param params.creditText - 表示するクレジット文言。無ければ `null`。
   * @param params.properties - 検索用のプロパティ。
   */
  constructor(params: {
    id: string;
    url: string;
    provenance: ImageProvenance;
    licenseName: string | null;
    creditRequired: boolean;
    creditText: string | null;
    properties: ImageProperties;
  }) {
    super(params.id);
    this.url = params.url;
    this.provenance = params.provenance;
    this.licenseName = params.licenseName;
    this.creditRequired = params.creditRequired;
    this.creditText = params.creditText;
    this.properties = params.properties;
  }

  /**
   * 記事に使ってよい状態かを判定する。
   *
   * **クレジットが要るのに文言が無い画像は不正**とする。義務があることだけ分かっていて何を出すか
   * 決まっていない画像を載せると、表示義務を満たせないため。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return (
      this.id.length > 0 &&
      ImageAsset.isHttpUrl(this.url) &&
      this.properties.subject.length > 0 &&
      this.properties.topicField.length > 0 &&
      (!this.creditRequired || (this.creditText !== null && this.creditText.length > 0))
    );
  }

  /**
   * 読者に必ず示すべき文言を返す。
   *
   * AI 生成画像は**設定に関わらず**明示する（報道で黙って載せない）。それ以外はクレジット義務が
   * あるときだけ文言を返す。
   * @returns 表示する文言。何も出さなくてよければ `null`。
   */
  disclosure(): string | null {
    if (this.provenance === ImageProvenance.AiGenerated) {
      return this.creditText === null ? "AI生成画像" : `AI生成画像・${this.creditText}`;
    }
    return this.creditRequired ? this.creditText : null;
  }

  /**
   * 文字列が http/https の絶対 URL かを判定する。
   * @param value - 判定対象。
   * @returns http/https の絶対 URL なら `true`。
   */
  private static isHttpUrl(value: string): boolean {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  /**
   * 検証済みの {@link ImageAsset} を生成する（不正なら送出）。
   * @param params - 生成パラメータ（コンストラクタと同じ）。
   * @returns 検証済みの {@link ImageAsset}。
   * @throws {InvalidImageAssetError} URL が http(s) でない、被写体・分野が空、
   *   またはクレジットが要るのに文言が無い場合。
   */
  static of(params: ConstructorParameters<typeof ImageAsset>[0]): ImageAsset {
    const asset = new ImageAsset(params);
    if (!asset.isValid()) {
      throw new InvalidImageAssetError(
        "url must be http(s), subject/topicField must be non-empty, and creditText is required when creditRequired",
        params,
      );
    }
    return asset;
  }
}
