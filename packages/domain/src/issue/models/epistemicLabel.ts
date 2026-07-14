// 因果ノードの認識ラベル。「その主張がどういう性質か」を言語非依存の enum で持つ。
// 値は永続化・配信で使う安定した文字列。

/**
 * 認識ラベル。
 *
 * - `Fact` … 事実
 * - `Background` … 背景
 * - `Prediction` … 予測
 * - `Disputed` … 諸説あり
 */
export enum EpistemicLabel {
  Fact = "FACT",
  Background = "BACKGROUND",
  Prediction = "PREDICTION",
  Disputed = "DISPUTED",
}
