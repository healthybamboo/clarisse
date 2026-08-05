// @clarisse/domain — admin と web が共有する“純粋な”ドメイン層。
// I/O（DB ドライバ・wrangler・fs・HTTP）は一切持たない。永続化（D1 の行型・SQL・
// マッパ）は @clarisse/db に置く（clarisse-engineering skill の依存規則）。
//
// 構成要素は kernel の ValueObject / Entity を継承したクラスで実装する。対象ごとに
// src/<対象>/ を切り、中に models/ を置いて適度に分割する。
// consumer は必ずこの barrel（@clarisse/domain）からのみ import する。

export * from "./adSlot";
export * from "./article";
export * from "./category";
export * from "./errors";
export * from "./event";
export * from "./imageAsset";
export * from "./issue";
export * from "./kernel";
export * from "./mapping";
export * from "./opinionMap";
export * from "./outlet";
export * from "./region";
export * from "./valueObject";
