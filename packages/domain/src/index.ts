// @clarisse/domain — admin と web が共有する“純粋な”ドメイン層のスキャフォルド。
// I/O（DB ドライバ・wrangler・fs・HTTP）は一切持たない。永続化（D1 の行型・SQL・
// マッパ）は @clarisse/db に置く（clarisse-engineering skill の依存規則）。
//
// 対象（ドメインオブジェクト）ごとに src/<対象>/ を切り、中に models/ を置いて適度に分割する。
// 本 PR は「環境セットアップ」にスコープを絞るため、集約（region / category / outlet /
// issue / causalMap / opinionMap など）とその公開面はまだ持たない。後続 PR で追加する。
export {};
