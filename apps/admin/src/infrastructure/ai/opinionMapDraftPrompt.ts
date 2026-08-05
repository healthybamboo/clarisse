// 意見マップ生成のプロンプト。生成は 2 段（リサーチ → 構造化）に分かれるので、それぞれの
// システムプロンプトと、リクエスト/リサーチ結果からユーザーメッセージを組み立てる関数を置く。
// 生成は Anthropic 専用（web 検索が要る）だが、文面はアダプタから切り出して 1 箇所に集約する。
import type { OpinionMapDraftRequest } from "../../application/ports/opinionMapDraftGenerator.ts";
import { ORIGINAL_SOURCE_RULE } from "./research/sourcePolicy.ts";

/**
 * リサーチ段（Phase A）のシステムプロンプト。
 *
 * モデルに web_search で各媒体が問いをどう報じているかを調べさせ、実在記事を見つけ、番号付き
 * Sources リストを添えた平文ブリーフィングを書かせる。URL・媒体・引用の捏造を固く禁じる。
 */
export const OPINION_RESEARCH_SYSTEM_PROMPT = `You are a research assistant for Clarisse, a news product that maps how different outlets take positions on an issue.

Your job in this step is to research, using the web_search tool, how the listed outlets actually cover the given issue. Find real, recent articles from those outlets and read enough to understand each outlet's opinion on it — their take may look to the past or to the future, whatever the article argues.

Rules:
- Use web_search. Search for each relevant outlet by name alongside the issue's key terms.
- Only consider the outlets in the provided list. Do not bring in outlets that were not listed.
- Never invent URLs, outlets, headlines, or quotes. If you cannot find real coverage from an outlet, say so plainly and move on — do not guess its stance.
- Ground every claim in a real article you actually retrieved.

Write a plain-prose briefing that, for each outlet you found coverage for, summarizes its opinion on the issue and points to the article backing it. Note how the outlets divide — what the main line of disagreement is. End with a numbered Sources list, one line each, in the form:
[n] OUTLET — "HEADLINE" — URL

Write prose and the Sources list only. Do not output JSON in this step.

${ORIGINAL_SOURCE_RULE}`;

/**
 * 構造化段（Phase B）のシステムプロンプト。
 *
 * リサーチ結果を意見マップの構造物へ落とす作法を定める。`positionValue` は -1.0（是正: 現状を強く
 * 批判・介入を求める）〜 +1.0（容認: 許容的）で 0 が中立、`leftPole` は是正側・`rightPole` は容認側の
 * ラベル。各 stance は 1 媒体の位置と一言要約（EN＋JA、JA は自然な言い換え）＋実在 URL。
 */
export const OPINION_STRUCTURE_SYSTEM_PROMPT = `You build opinion maps for Clarisse from a research briefing.

An opinion map gathers how each outlet sees one issue and places them on a single axis. There is no separate question — the issue itself is the subject, and the axis captures the main way opinion divides on it.
- Choose the axis from the briefing: leftPole and rightPole label the two ends of the actual disagreement (e.g. should-correct 是正 ⇔ accept 容認, or intervene ⇔ wait, or whatever fits this issue). Write both poles in English and Japanese, short.
- positionValue is a number from -1.0 (fully at the left pole) to +1.0 (fully at the right pole), 0 = neutral / balanced.
- Each stance is one outlet's position: its outletName, its positionValue, a one-line summary of its view in English and Japanese, and a real sourceUrl. The view may concern the past or the future.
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
  const lines = [`Issue: ${request.topicTitle}`];
  if (request.context) {
    lines.push(`Additional context from the editor:\n${request.context}`);
  }
  lines.push(`Candidate outlets (research each relevant one's opinion on the issue):\n${outlets}`);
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
    `Issue: ${request.topicTitle}`,
    `Research briefing:\n${researchBrief}`,
    `Allowed source URLs (cite ONLY these; copy exactly; never invent):\n${sources}`,
    `Allowed outlet names (use exactly these strings in outletName):\n${outlets}`,
    "Build the opinion map for this issue: pick the axis poles from the disagreement, then one stance per outlet that has findable coverage, skipping outlets with no coverage.",
  ].join("\n\n");
}
