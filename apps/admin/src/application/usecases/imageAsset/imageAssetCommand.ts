// 画像登録のユースケース入力（コマンド）。境界検証は interface 層（zod）が担う。
import type {
  ImageBrightness,
  ImageColorTone,
  ImageComposition,
  ImageMood,
  ImageProvenance,
} from "@clarisse/domain";

/**
 * 画像 1 枚の登録・更新でユースケースが受け取る検証済みコマンド。
 * @property id - 画像 ID（interface 層で採番）。
 * @property url - 公開 URL。
 * @property provenance - 出所。
 * @property licenseName - ライセンス名。無ければ `null`。
 * @property creditRequired - クレジット表示が要るなら `true`。
 * @property creditText - 表示する文言。要らないなら `null`。
 * @property subject - 被写体。
 * @property scene - 場面。
 * @property topicField - 分野。
 * @property mood - 雰囲気。
 * @property dominantColor - 主色。
 * @property colorTone - 色調。
 * @property brightness - 明るさ。
 * @property composition - 構図。
 * @property hasPeople - 人物が写っているか。
 * @property hasText - 文字が写り込んでいるか。
 * @property keywords - 補助キーワード。
 */
export interface ImageAssetCommand {
  id: string;
  url: string;
  provenance: ImageProvenance;
  licenseName: string | null;
  creditRequired: boolean;
  creditText: string | null;
  subject: string;
  scene: string;
  topicField: string;
  mood: ImageMood;
  dominantColor: string;
  colorTone: ImageColorTone;
  brightness: ImageBrightness;
  composition: ImageComposition;
  hasPeople: boolean;
  hasText: boolean;
  keywords: string[];
}
