// errors/ — ドメインの値検証エラーを集約するモジュール。基底 InvalidValueError と、
// 各値オブジェクトの Invalid*Error をここへまとめる（VO の隣に散らさない）。
export * from "./invalidSlugError";
export * from "./invalidValueError";
