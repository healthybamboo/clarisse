// D1（配信）スキーマの唯一の定義。対象ごとに 1 ファイル 1 テーブルで分割し、各ファイルの TSDoc が
// 対応するドメインエンティティ（@clarisse/domain）または導出元テーブルへリンクする。ここはサブバレル。
//
// 規約: id=TEXT / bool=INTEGER(0|1) / i18n=TEXT(JSON) / 時刻=TEXT(ISO8601)。D1 は「公開済みの
// 参照的に閉じた部分集合」（配信キャッシュ）。所有 → 子側 FK。月次シャーディングは MVP 対象外（単一 D1）。
// 変更 → `pnpm --filter @clarisse/db db:generate` で migration を生成し wrangler で適用（手書き DDL 禁止）。
//
// 2 層構成: (A) コア部分集合 p_*（公開済みエンティティを同型に写す）／
//           (B) 派生ビュー v_*（写像時に算出する集計・非正規化。読み取り時の join を減らす）。

// (A) コア部分集合 p_*
export * from "./pArticle";
export * from "./pCategory";
export * from "./pCausalEdge";
export * from "./pCausalLink";
export * from "./pCausalMap";
export * from "./pCausalNode";
export * from "./pEvent";
export * from "./pMediaOutlet";
export * from "./pOpinionMap";
export * from "./pStance";
export * from "./pTopic";

// (B) 派生ビュー v_*
export * from "./vArticleRelated";
export * from "./vContestedPoint";
export * from "./vEventBranch";
export * from "./vOpinionStance";
export * from "./vRankingEntry";
export * from "./vTopicCard";
