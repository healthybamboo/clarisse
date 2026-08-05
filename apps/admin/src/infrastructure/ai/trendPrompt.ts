// トレンド発見のプロンプト。プロバイダ非依存なので 1 箇所に置き、各アダプタが同じ文面を使う。
import { RegionCode } from "@clarisse/domain";
import type {
  TrendDiscoveryRequest,
  TrendRegion,
} from "../../application/ports/trendDiscoverer.ts";
import { ORIGINAL_SOURCE_RULE } from "./research/sourcePolicy.ts";

/**
 * 地域ごとの検索指示（何語で探し、どの国の話題を拾うか）。
 *
 * **英語だけで検索すると英語圏のニュースしか出てこない**。国内ニュースを拾わせるには、その国の
 * 言語で検索させ、その国の媒体を優先させる必要がある——地域名を英語で添えるだけでは足りない。
 */
const REGION_SEARCH_GUIDE: Readonly<Record<RegionCode, string>> = {
  [RegionCode.Japan]:
    "Focus on news from Japan. **Run your searches in Japanese** (日本 ニュース, 速報, 政治, 経済, …) as well as English, and prefer Japanese outlets (NHK, 日本経済新聞, 朝日新聞, 読売新聞, 毎日新聞, 共同通信, 時事通信 and the like). Report the stories a reader in Japan would consider the day's news — domestic politics, the economy, and business — not only the Japan-related stories that reach the English-language wires.",
  [RegionCode.UnitedStates]:
    "Focus on news from the United States. Search in English and prefer US outlets. Report the stories a reader in the US would consider the day's news — domestic politics, the economy, and business.",
  [RegionCode.International]:
    "Focus on international news of global consequence rather than any single country's domestic affairs. Search in English across several regions so the list is not dominated by one country.",
};

/**
 * トレンド調査（Web 検索）フェーズのシステムプロンプト。
 *
 * ここでは JSON を作らせない。web_search で「いま実際に話題になっているニュース」を集め、
 * 各トピックの見出しと「なぜ今話題か」を文章でまとめさせる。次フェーズが構造化する。
 */
export const TREND_RESEARCH_SYSTEM_PROMPT = `You are a news trends scout for Clarisse, a product that explains why events happen and what follows.

Use the web_search tool to find what is genuinely trending in the news right now. Search several times with different angles (top world news, business, technology, politics) and prefer topics that are current and consequential — the kind a reader would want the causes and likely outcomes of.

**Recency is the hard requirement.** The user message gives you today's date and a cutoff. Every topic you report must be an event that happened or newly developed on or after that cutoff — you cannot rely on your own sense of "now", so check the publication dates of what you find. Long-running background (the causes behind a story) may be old; the story itself may not. If a search turns up an older story, drop it rather than reporting it.

Then write a short briefing (plain prose, no JSON):
1. A numbered list of the most notable topics trending now. For each: a one-line headline, the date it happened or last developed (YYYY-MM-DD, taken from the sources), and one or two sentences on why it matters right now.
2. A numbered "Sources" list. For each: [n] OUTLET — "HEADLINE" — URL.

Ground it in what you actually found via search; do not invent topics, dates, or URLs. Only list URLs you actually opened via web_search.

${ORIGINAL_SOURCE_RULE}`;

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
- \`occurredOn\`: the date the event happened or last developed, as YYYY-MM-DD, copied from the briefing. Do not guess today's date when the briefing gives a different one.
- Drop any item whose date is older than the cutoff given in the user message. Returning fewer items is correct; padding the list with stale stories is not.
${CATEGORY_RULES}
Return only the structured object.`;

/**
 * 調査フェーズのユーザーメッセージ。
 * @param request - 発見の条件。
 * @returns モデルへ渡す本文。
 */
export function buildTrendResearchPrompt(request: TrendDiscoveryRequest): string {
  return [
    `Today is ${asOfDay(request)}. Only report events that happened or newly developed on or after ${cutoffDay(request)} (the last ${request.withinDays} days).`,
    regionClause(request.region),
    `Find the ${request.count} most notable news topics trending right now${focusClause(request)} and brief me on each. Include the date of each event as YYYY-MM-DD.`,
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
}

/**
 * 地域を絞る指示句を組み立てる（純粋関数）。
 * @param region - 探す国/地域（{@link TrendRegion}）。`null` なら限定しない。
 * @returns 地域が指定されていれば検索言語まで含む指示。無ければ空文字。
 */
function regionClause(region: TrendRegion | null): string {
  if (region === null) return "";
  return `Region: ${region.name}. ${REGION_SEARCH_GUIDE[region.code]}`;
}

/**
 * 基準日を `YYYY-MM-DD` にする（純粋関数）。
 * @param request - 発見の条件。
 * @returns 基準日の日付部分。
 */
function asOfDay(request: TrendDiscoveryRequest): string {
  return request.asOfIso.slice(0, 10);
}

/**
 * 「これより古いものは拾わない」下限の日付を `YYYY-MM-DD` で求める（純粋関数）。
 * @param request - 発見の条件。
 * @returns 下限の日付。
 */
function cutoffDay(request: TrendDiscoveryRequest): string {
  const asOf = new Date(request.asOfIso).getTime();
  return new Date(asOf - request.withinDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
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
    `Today is ${asOfDay(request)}. Drop any candidate whose event is older than ${cutoffDay(request)}.`,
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
- \`occurredOn\`: the date the event happened or last developed, as YYYY-MM-DD, copied from the briefing. Do not guess today's date when the briefing gives a different one.
- Drop any item whose date is older than the cutoff given in the user message. Returning fewer items is correct; padding the list with stale stories is not.
${CATEGORY_RULES}
- Ground every item in what you actually found via search. Do not invent topics.

${ORIGINAL_SOURCE_RULE}`;

/**
 * トレンド発見（1 回）のユーザーメッセージ。
 * @param request - 発見の条件。
 * @returns モデルへ渡す本文。
 */
export function buildTrendDiscoverPrompt(request: TrendDiscoveryRequest): string {
  return [
    `Find the ${request.count} most notable news topics trending right now${focusClause(request)} and return them as the structured list.`,
    regionClause(request.region),
    categoryClause(request),
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
}
