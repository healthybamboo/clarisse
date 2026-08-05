import { ValueObjectBase } from "../../kernel";

/** バナー画像・リンク先として受理する URL の形（http/https のみ）。 */
const HTTP_URL = /^https?:\/\/\S+$/;

/**
 * 直販バナーの素材。
 *
 * 広告主から預かった画像とリンク先、および表示に添える名前。**画像とリンク先の両方が揃って
 * 初めて広告として成立する**（片方だけでは押せない絵か、絵の無いリンクになる）。
 * @property imageUrl バナー画像の URL（http/https）。
 * @property linkUrl 遷移先の URL（http/https）。クリック計測はこの手前で行う。
 * @property advertiser 広告主の表示名。「広告」ラベルの隣に出して誰の広告かを示す。
 * @property alt 画像の代替テキスト。読み上げと画像が出ないときに使う。
 */
export class AdCreative extends ValueObjectBase {
  readonly imageUrl: string;
  readonly linkUrl: string;
  readonly advertiser: string;
  readonly alt: string;

  /**
   * @param params - 生成パラメータ。
   * @param params.imageUrl - バナー画像の URL。
   * @param params.linkUrl - 遷移先の URL。
   * @param params.advertiser - 広告主の表示名。
   * @param params.alt - 画像の代替テキスト。
   */
  constructor(params: { imageUrl: string; linkUrl: string; advertiser: string; alt: string }) {
    super();
    this.imageUrl = params.imageUrl;
    this.linkUrl = params.linkUrl;
    this.advertiser = params.advertiser;
    this.alt = params.alt;
  }

  /**
   * 画像・リンク先が http/https の URL で、広告主名が非空かを判定する。
   *
   * 代替テキストは空でもよい（装飾的なバナーもある）が、広告主名は**必ず要る**——誰の広告か
   * 示せない広告は出さない。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return (
      HTTP_URL.test(this.imageUrl) &&
      HTTP_URL.test(this.linkUrl) &&
      this.advertiser.trim().length > 0
    );
  }
}
