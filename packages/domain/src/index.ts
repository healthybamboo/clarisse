// @clarisse/domain — admin と web が共有する“純粋な”ドメイン層。
// I/O（DB ドライバ・wrangler・fs・HTTP）は一切持たない。永続化（D1 の行型・SQL・
// マッパ）は @clarisse/db に置く（clarisse-engineering skill の依存規則）。
//
// 対象（ドメインオブジェクト）ごとに src/<対象>/ を切り、中に models/ を置いて適度に分割する。
// 特定ドメインに属さない汎用部は valueObject/（VO）・mapping/（Mapper I/F）に独立させる。
// i18n（表示解決）はドメインでないので domain 外の @clarisse/i18n。公開面はこの barrel に集約。
export * from "./category";
export * from "./causalMap";
export * from "./issue";
export * from "./mapping";
export * from "./opinionMap";
export * from "./outlet";
export * from "./region";
export * from "./valueObject";
