/**
 * 画像の雰囲気。記事の論調と合う画像を選ぶために持つ。
 */
export enum ImageMood {
  /** 緊迫・深刻。 */
  Tense = "TENSE",
  /** 前向き・明るい。 */
  Positive = "POSITIVE",
  /** 中立・淡々。 */
  Neutral = "NEUTRAL",
}

/**
 * 画像の色調。カテゴリ配色と調和させるために持つ。
 */
export enum ImageColorTone {
  /** 寒色寄り。 */
  Cool = "COOL",
  /** 暖色寄り。 */
  Warm = "WARM",
  /** 無彩色寄り。 */
  Monochrome = "MONOCHROME",
}

/**
 * 画像の明るさ。見出しを重ねたときの可読性に効く。
 */
export enum ImageBrightness {
  Bright = "BRIGHT",
  Medium = "MEDIUM",
  Dark = "DARK",
}

/**
 * 画像の構図。主役（大きく敷く）とカード（小さく敷く）で向き不向きが変わる。
 */
export enum ImageComposition {
  /** 寄り（被写体が大きい）。 */
  CloseUp = "CLOSE_UP",
  /** 引き（広い画）。 */
  Wide = "WIDE",
  /** 俯瞰。 */
  Overhead = "OVERHEAD",
}

/**
 * 画像に付ける検索用のプロパティ（10 項目）。
 *
 * **自由タグではなく型付きの項目にする。** 「なぜこの画像が選ばれたか」を画面に出せる必要があり、
 * 外れたときに人が直せる必要もあるため（1 日に何十本も自動生成する運用で、説明できない選択は事故に
 * 気づけない）。取りこぼし用に `keywords` だけ自由入力を併設する。
 * @property subject - 被写体（例 `パソコン`）。
 * @property scene - 場面（例 `オフィス`）。
 * @property topicField - 分野（カテゴリ名に対応。選択の効きがいちばん強い）。
 * @property mood - 雰囲気（{@link ImageMood}）。
 * @property dominantColor - 主色（例 `青`）。
 * @property colorTone - 色調（{@link ImageColorTone}）。
 * @property brightness - 明るさ（{@link ImageBrightness}）。
 * @property composition - 構図（{@link ImageComposition}）。
 * @property hasPeople - 人物が写っているか。**加点ではなく除外に使う**——実在人物の写る画像を
 *   無関係な事件記事に当てるのは事故になる。
 * @property hasText - 画像内に文字が写り込んでいるか。**同じく除外に使う**——記事と矛盾する文字や
 *   別言語の文字が入った画像は誤読を生む。
 * @property keywords - 補助の自由キーワード（型付き項目で拾えないものの取りこぼし用）。
 */
export interface ImageProperties {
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
