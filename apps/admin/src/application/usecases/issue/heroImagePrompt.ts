// ヘッダー画像の指示文を組み立てる（純粋関数）。
//
// 文面は運用が決めたものをそのまま使う。ここで勝手に足したり言い換えたりしない——出来上がる絵が
// 変わるので、変えるなら運用の判断として変える。

import type { I18nText } from "@clarisse/i18n";
import { t } from "@clarisse/i18n";

/** 指示文の先頭に置く固定文（文字を入れさせないための指示を含む）。 */
const INSTRUCTION =
  "次のニュースのヘッダー画像を生成してください文字は含めないような画像を生成すること";

/**
 * 記事の見出しと説明からヘッダー画像の指示文を組み立てる（純粋関数）。
 *
 * 日本語の面を使う（記事の一次言語であり、指示文も日本語のため）。
 * @param title - 記事の見出し（{@link I18nText}）。
 * @param lead - 記事のリード文（{@link I18nText}）。
 * @returns 画像生成に渡す指示文。
 */
export function buildHeroImagePrompt(title: I18nText, lead: I18nText): string {
  return [INSTRUCTION, t(title, "ja"), t(lead, "ja")].join("\n");
}
