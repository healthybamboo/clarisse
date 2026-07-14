// mapper/ — D1 行 ↔ ドメインの変換（Mapper / DualMapper 実装）。1 ファイル 1 マッパー、
// 各マッパーに往復テスト。**クラスのみを export する**（定義側でインスタンス化しない）。
// インスタンスは消費側の DI コンテナが解決する（合成マッパーは他マッパーを注入）。
export * from "./article.mapper";
export * from "./articleInsert.mapper";
export * from "./category.mapper";
export * from "./categoryInsert.mapper";
export * from "./causalEdge.mapper";
export * from "./causalEdgeInsert.mapper";
export * from "./causalNode.mapper";
export * from "./causalNodeInsert.mapper";
export * from "./outlet.mapper";
export * from "./outletInsert.mapper";
export * from "./stance.mapper";
export * from "./stanceInsert.mapper";
export * from "./topicCard.mapper";
export * from "./topicInsert.mapper";
