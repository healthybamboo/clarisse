// D1（配信）スキーマの唯一の定義。対象ごとに 1 ファイル 1 テーブルで分割し、各ファイルの TSDoc が
// 対応するドメインエンティティ（@clarisse/domain）へリンクする。ここはサブバレル（再 export のみ）。
//
// 規約: id=TEXT / bool=INTEGER(0|1) / i18n=TEXT(JSON) / 時刻=TEXT(ISO8601)。D1 は「公開済みの
// 参照的に閉じた部分集合」（配信キャッシュ）。所有 → 子側 FK。月次シャーディングは MVP 対象外（単一 D1）。
// 変更 → `pnpm --filter @clarisse/db db:generate` で migration を生成し wrangler で適用（手書き DDL 禁止）。
export * from "./pArticle";
export * from "./pCategory";
export * from "./pCausalEdge";
export * from "./pCausalMap";
export * from "./pCausalNode";
export * from "./pMediaOutlet";
export * from "./pOpinionMap";
export * from "./pStance";
export * from "./pTopic";
