// 因果ノードの位置づけ。焦点を中心に原因（上流）と未来（下流）へ広がる。
// 値は永続化・配信で使う安定した文字列。

/**
 * 因果ノードの位置づけ。
 *
 * - `Cause` … 原因（上流）
 * - `Focal` … 注目（中心。1 マップにちょうど 1 つ）
 * - `Future` … 未来（下流）
 */
export enum NodePosition {
  Cause = "CAUSE",
  Focal = "FOCAL",
  Future = "FUTURE",
}
