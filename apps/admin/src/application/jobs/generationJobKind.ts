// バックグラウンド実行する生成処理の種別。admin の運用概念であってドメイン（reader へ配信される
// 概念）ではないので @clarisse/domain には置かない（NotificationEvent と同じ扱い）。

/**
 * バックグラウンドで走らせる生成処理の種別。
 *
 * - `TrendDiscovery` … いま話題の主題を拾う（**この段だけで完結し、拾えたら次の段を積む**）
 * - `IssueDrafts` … 複数の主題からイシューの下書きをまとめて生成する（直列）
 * - `OpinionMap` … ある issue の意見マップを生成する
 *
 * 値は永続化（`generation_jobs.kind`）に載る安定した文字列。**種別を増やすときはここに値を足し、
 * パラメータの形（`generationJobParams.ts`）と実行分岐（`RunGenerationJob`）を足す**。
 */
export enum GenerationJobKind {
  TrendDiscovery = "TREND_DISCOVERY",
  IssueDrafts = "ISSUE_DRAFTS",
  OpinionMap = "OPINION_MAP",
}
