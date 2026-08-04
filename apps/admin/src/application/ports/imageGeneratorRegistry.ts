// 画像生成器を引く契約。使えるかどうかは**実行時**に決まる——API キーは設定画面から登録・削除
// できるので、起動時の判定を固定できない。実装は infrastructure（鍵は DB 優先・env フォールバック）。
import type { ImageGenerator } from "./imageGenerator.ts";

/**
 * 画像生成器を引く契約。
 */
export interface ImageGeneratorRegistry {
  /**
   * いま使える画像生成器を返す。
   * @returns 使える {@link ImageGenerator}。鍵が無ければ `null`。
   */
  find(): Promise<ImageGenerator | null>;
}
