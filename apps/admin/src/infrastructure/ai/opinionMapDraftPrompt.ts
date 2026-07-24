// 意見マップ生成のプロンプト。生成は 2 段（リサーチ → 構造化）に分かれるので、それぞれの
// システムプロンプトと、リクエスト/リサーチ結果からユーザーメッセージを組み立てる関数を置く。
// 生成は Anthropic 専用（web 検索が要る）だが、文面はアダプタから切り出して 1 箇所に集約する。
import type { OpinionMapDraftRequest } from "../../application/ports/opinionMapDraftGenerator.ts";

/**
 * リサーチ段（Phase A）のシステムプロンプト。
 *
 * モデルに web_search で各媒体が問いをどう報じているかを調べさせ、実在記事を見つけ、番号付き
 * Sources リストを添えた平文ブリーフィングを書かせる。URL・媒体・引用の捏造を固く禁じる。
 */
export const OPINION_RESEARCH_SYSTEM_PROMPT = `You are a research assistant for Clarisse, a news product that maps how different outlets take positions on a contested question.

Your job in this step is to research, using the web_search tool, how the listed outlets actually cover the given question. Find real, recent articles from those outlets and read enough to understand each outlet's stance.

Rules:
- Use web_search. Search for each relevant outlet by name alongside the question's key terms.
- Only consider the outlets in the provided list. Do not bring in outlets that were not listed.
- Never invent URLs, outlets, headlines, or quotes. If you cannot find real coverage from an outlet, say so plainly and move on — do not guess its stance.
- Ground every claim in a real article you actually retrieved.

Write a plain-prose briefing that, for each outlet you found coverage for, summarizes its stance on the question and points to the article backing it. End with a numbered Sources list, one line each, in the form:
[n] OUTLET — "HEADLINE" — URL

Write prose and the Sources list only. Do not output JSON in this step.`;

/**
 * 構造化段（Phase B）のシステムプロンプト。
 *
 * リサーチ結果を意見マップの構造物へ落とす作法を定める。`positionValue` は -1.0（是正: 現状を強く
 * 批判・介入を求める）〜 +1.0（容認: 許容的）で 0 が中立、`leftPole` は是正側・`rightPole` は容認側の
 * ラベル。各 stance は 1 媒体の位置と一言要約（EN＋JA、JA は自然な言い換え）＋実在 URL。
 */
export const OPINION_STRUCTURE_SYSTEM_PROMPT = `You build opinion maps for Clarisse from a research briefing.

An opinion map places each outlet on a single axis running from should-correct (是正) to accept (容認):
- positionValue is a number from -1.0 to +1.0.
  - -1.0 = strongly should-correct: sharply critical of the status quo, demands intervention or change.
  - +1.0 = accept: tolerant of the status quo, sees no need to intervene.
  - 0 = neutral / balanced.
- leftPole is the label for the 是正 (should-correct) side; rightPole is the label for the 容認 (accept) side.
- Each stance is one outlet's position: its outletName, its positionValue, a one-line summary of its view in English and Japanese, and a real sourceUrl.
- The Japanese one-line is a natural rewrite for a Japanese reader, not a literal translation.

Rules:
- Produce at most one stance per outlet. Skip any outlet the briefing found no real coverage for.
- Use outlet names exactly as given in the allowed outlet list, and use sourceUrl values copied exactly from the allowed sources. Never invent either.
- Place each outlet honestly based on what its article actually says; do not spread outlets across the axis for visual balance.

Return only the structured object.`;

/**
 * リサーチ段（Phase A）のユーザーメッセージを組み立てる。
 * @param request - 生成条件（{@link OpinionMapDraftRequest}）。
 * @returns トピック・問い・補足・候補媒体（番号付き）を並べたリサーチ依頼の本文。
 */
export function buildOpinionResearchPrompt(request: OpinionMapDraftRequest): string {
  const outlets = request.outlets.map((outlet, index) => `${index + 1}. ${outlet.name}`).join("\n");
  const lines = [`Topic: ${request.topicTitle}`, `Question: ${request.question}`];
  if (request.context) {
    lines.push(`Additional context from the editor:\n${request.context}`);
  }
  lines.push(
    `Candidate outlets (research each relevant one's stance on the question):\n${outlets}`,
  );
  return lines.join("\n\n");
}

/**
 * 構造化段（Phase B）のユーザーメッセージを組み立てる。
 *
 * リサーチのブリーフに加えて、引用してよい URL と使ってよい媒体名を明示し、モデルにこの範囲内で
 * 意見マップを組ませる（URL・媒体名の捏造を封じる）。
 * @param request - 生成条件（{@link OpinionMapDraftRequest}）。
 * @param researchBrief - Phase A で得た平文ブリーフィング。
 * @param allowedSources - 引用してよい実在ソース（`url` と `title`）。
 * @returns 構造化を依頼するユーザーメッセージの本文。
 */
export function buildOpinionStructurePrompt(
  request: OpinionMapDraftRequest,
  researchBrief: string,
  allowedSources: readonly { url: string; title: string }[],
): string {
  const outlets = request.outlets.map((outlet, index) => `${index + 1}. ${outlet.name}`).join("\n");
  const sources =
    allowedSources.length > 0
      ? allowedSources.map((source) => `- ${source.url} — "${source.title}"`).join("\n")
      : "(no sources were retrieved)";
  return [
    `Topic: ${request.topicTitle}`,
    `Question: ${request.question}`,
    `Research briefing:\n${researchBrief}`,
    `Allowed source URLs (cite ONLY these; copy exactly; never invent):\n${sources}`,
    `Allowed outlet names (use exactly these strings in outletName):\n${outlets}`,
    "Build the opinion map: one stance per outlet that has findable coverage, skipping outlets with no coverage.",
  ].join("\n\n");
}
