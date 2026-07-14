// kernel/ — ドメイン構成要素の基底（ValueObject / Entity の契約と基底クラス）。
// 各対象ディレクトリはここを継承して VO / Entity を定義する。値検証エラーは errors/ に集約。
export * from "./domainObject";
export * from "./entity";
export * from "./valueObject";
