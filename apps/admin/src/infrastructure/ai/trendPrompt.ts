// トレンド発見のプロンプト。プロバイダ非依存なので 1 箇所に置き、各アダプタが同じ文面を使う。
import type { TrendDiscoveryRequest } from "../../application/ports/trendDiscoverer.ts";

/**
 * トレンド調査（Web 検索）フェーズのシステムプロンプト。
 *
 * ここでは JSON を作らせない。web_search で「いま実際に話題になっているニュース」を集め、
 * 各トピックの見出しと「なぜ今話題か」を文章でまとめさせる。次フェーズが構造化する。
 */
export const TREND_RESEARCH_SYSTEM_PROMPT = `You are a news trends scout for Clarisse, a product that explains why events happen and what follows.

Use the web_search tool to find what is genuinely trending in the news right now. Search several times with different angles (top world news, business, technology, politics) and prefer topics that are current and consequential — the kind a reader would want the causes and likely outcomes of.

Then write a short briefing (plain prose, no JSON): a numbered list of the most notable topics trending now. For each: a one-line headline and one or two sentences on why it matters right now. Ground it in what you actually found via search; do not invent topics.`;

/**
 * カテゴリ分類の指示（構造化フェーズ共通）。
 *
 * 「速報」のような当たり障りのない箱に全部を放り込ませないことが目的。主題そのものの分野で
 * 選ばせ、速報性は分野ではないと明示する。
 */
const CATEGORY_RULES = `- \`category\`: classify the topic into exactly one category, copied verbatim from the allowed list given in the user message. Pick the category that matches the topic's subject matter (politics, economy, technology, sports, …). Do not default to a breaking-news category just because the story is recent — recency is not a subject. Use a breaking-news category only for a still-unfolding emergency with no better subject fit. Never invent a category name outside the list.`;

/**
 * トレンド構造化フェーズのシステムプロンプト。
 */
export const TREND_STRUCTURE_SYSTEM_PROMPT = `You turn a trends briefing into a clean, structured list for an editor to pick from.

Rules:
- Each item is one distinct topic. No duplicates, no umbrella items that bundle several stories.
- \`headline\`: a concise, specific one-line topic (this becomes the subject a causal map is built around). Write it in Japanese.
- \`summary\`: one or two sentences on why it is notable right now, also in Japanese.
${CATEGORY_RULES}
Return only the structured object.`;

/**
 * 調査フェーズのユーザーメッセージ。
 * @param request - 発見の条件。
 * @returns モデルへ渡す本文。
 */
export function buildTrendResearchPrompt(request: TrendDiscoveryRequest): string {
  return `Find the ${request.count} most notable news topics trending right now${focusClause(request)} and brief me on each.`;
}

/**
 * 分野を絞る指示句を組み立てる（純粋関数）。
 * @param request - 発見の条件。
 * @returns `focus` があれば「その分野に限る」旨の句。無ければ空文字。
 */
function focusClause(request: TrendDiscoveryRequest): string {
  return request.focus === null ? "" : ` in the ${request.focus} news category`;
}

/**
 * 構造化フェーズのユーザーメッセージ。
 * @param request - 発見の条件。
 * @param brief - 調査フェーズが返した文章。
 * @returns モデルへ渡す本文。
 */
export function buildTrendStructurePrompt(request: TrendDiscoveryRequest, brief: string): string {
  return [
    `Turn the briefing below into at most ${request.count} distinct trend candidates.`,
    categoryClause(request),
    `Briefing:\n${brief}`,
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
}

/**
 * 分類させるカテゴリ選択肢の指示句を組み立てる（純粋関数）。
 * @param request - 発見の条件。
 * @returns 選択肢があれば「この一覧から選べ」という句。空なら空文字。
 */
function categoryClause(request: TrendDiscoveryRequest): string {
  if (request.categories.length === 0) return "";
  return [
    "Allowed categories (copy one verbatim into `category` for each item):",
    request.categories.map((name) => `- ${name}`).join("\n"),
  ].join("\n");
}

/**
 * トレンド発見（Web 検索＋構造化を 1 回で行うプロバイダ向け）のシステムプロンプト。
 *
 * OpenAI の Responses API は web_search ツールと structured outputs を同時に使えるので、調査と整形を
 * 分けず 1 回で行う。実在の話題だけを返す（捏造しない）。
 */
export const TREND_DISCOVER_SYSTEM_PROMPT = `You are a news trends scout for Clarisse, a product that explains why events happen and what follows.

Use the web_search tool to find what is genuinely trending in the news right now (search several angles: top world news, business, technology, politics). Then return the most notable topics as the structured list.

Rules:
- Each item is one distinct topic. No duplicates, no umbrella items bundling several stories.
- \`headline\`: a concise, specific one-line topic (this becomes the subject a causal map is built around), written in Japanese.
- \`summary\`: one or two sentences on why it is notable right now, also in Japanese.
${CATEGORY_RULES}
- Ground every item in what you actually found via search. Do not invent topics.`;

/**
 * トレンド発見（1 回）のユーザーメッセージ。
 * @param request - 発見の条件。
 * @returns モデルへ渡す本文。
 */
export function buildTrendDiscoverPrompt(request: TrendDiscoveryRequest): string {
  return [
    `Find the ${request.count} most notable news topics trending right now${focusClause(request)} and return them as the structured list.`,
    categoryClause(request),
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
}
