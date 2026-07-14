// kernel/ — ドメイン構成要素の基底（ValueObject / Entity の契約と基底クラス、値検証エラーの基底）。
// 各対象ディレクトリはここを継承して VO / Entity を定義する。
export * from "./domainObject";
export * from "./entity";
export * from "./errors";
export * from "./valueObject";
