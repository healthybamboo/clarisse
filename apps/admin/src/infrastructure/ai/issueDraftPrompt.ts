// 下書き生成のプロンプト。プロバイダ非依存なので 1 箇所に置き、各アダプタが同じ文面を使う
// （プロバイダを変えても「何を作らせているか」が変わらないようにする＝比較の条件を揃える）。
import type { IssueDraftRequest } from "../../application/ports/issueDraftGenerator.ts";
import { SOURCED_ISSUE_DRAFT_JSON_SCHEMA } from "./issueDraft.schema.ts";
import { ORIGINAL_SOURCE_RULE } from "./research/sourcePolicy.ts";

/**
 * 因果マップの書き方をモデルに教えるシステムプロンプト。
 *
 * Clarisse の因果マップは「原因 → 注目 → 未来」の 1 本の背骨で、ノードは主張 1 つ・確からしさ付き。
 * ここで形と作法（憶測は confidence を下げる／両論あるものは DISPUTED）を明示する。
 */
export const ISSUE_DRAFT_SYSTEM_PROMPT = `You build causal maps for Clarisse, a news product that explains *why* something happened and *what follows from it*.

A causal map has one focal node (the news event itself), a set of causes above it, and a set of outlooks below it. Each node is a single claim, written so a reader who knows nothing about the topic can follow it.

Rules:
- Every node needs both English and Japanese text. The Japanese is a natural rewrite, not a literal translation.
- \`confidence\` is your honest probability that the claim is true, 0-100. Established facts sit high; contested readings and forecasts sit low. Do not put everything at 80.
- \`label\`: FACT for something established, BACKGROUND for standing conditions that made it possible, PREDICTION for what may follow, DISPUTED when credible sources disagree.
- \`weight\` (0.0-1.0) is how strongly this node bears on its parent — the main driver is near 1.0, a minor contributor near 0.2.
- Use \`children\` for a cause behind a cause, or a knock-on effect of an outlook. At most two per node, and only when it genuinely adds explanation. Otherwise pass [].
- Causes explain the focal event. Outlooks follow from it. Do not restate the focal event as a cause or an outlook.
- Prefer specific, checkable claims over vague ones. If you are not confident a detail is real, leave it out rather than inventing a number, name, or date.

Return only the structured object.`;

/**
 * ディープリサーチ（web 検索）フェーズのシステムプロンプト。
 *
 * ここではまだ因果マップの JSON を作らせない。実在の記事を web 検索で集め、何が起きたか・
 * その原因・その先を、出典（媒体・見出し・URL）付きで文章としてまとめさせる。次フェーズが
 * この調査結果を構造化するので、URL を捏造させないことが最重要。
 */
export const ISSUE_RESEARCH_SYSTEM_PROMPT = `You are a research assistant for Clarisse, a news product that explains *why* an event happened and *what follows from it*.

Your job in this step is RESEARCH, not writing the final structure. Use the web_search tool to find real, recent, reputable articles about the topic. Then write a briefing that a colleague will turn into a causal map.

Do this:
- Search several times with different queries to cover the event itself, its causes, and its likely consequences.
- Aim to retrieve at least one reputable source for the event itself AND for each major cause and outlook you expect to propose, so every factual claim in the map can be grounded in a real article. If a promising cause or outlook has no source yet, search again before giving up on it.
- Ground every claim in an article you actually retrieved. Never invent a URL, outlet, headline, date, or figure. If you cannot find a source for something, say so plainly rather than guessing.
- Note where reputable sources disagree.

Then output, in plain prose (no JSON):
1. A short synthesis of what happened, the main causes, and the main outlooks.
2. A numbered "Sources" list. For each: [n] OUTLET — "HEADLINE" — URL — one sentence on what it establishes.

Only list URLs you actually opened via web_search.

${ORIGINAL_SOURCE_RULE}`;

/**
 * リサーチフェーズのユーザーメッセージを組み立てる。
 * @param request - 生成条件（{@link IssueDraftRequest}）。
 * @returns モデルへ渡す本文。
 */
export function buildResearchPrompt(request: IssueDraftRequest): string {
  const lines = [`Research this news topic and brief me with sources.`, `Topic: ${request.topic}`];
  if (request.context) {
    lines.push(`Context from the editor:\n${request.context}`);
  }
  return lines.join("\n\n");
}

/**
 * 構造化フェーズのユーザーメッセージを組み立てる。
 *
 * リサーチの文章と、実際に取得できた URL の許可リストを渡し、各ノードの `sources` には
 * この許可リストの URL だけを使わせる（捏造 URL の混入を防ぐ）。
 * @param request - 生成条件（{@link IssueDraftRequest}）。
 * @param researchBrief - リサーチフェーズが返した文章。
 * @param allowedSources - web 検索で実際に取得した記事（媒体名は不明なので URL と見出しのみ）。
 * @returns モデルへ渡す本文。
 */
export function buildSourcedStructurePrompt(
  request: IssueDraftRequest,
  researchBrief: string,
  allowedSources: readonly { url: string; title: string }[],
): string {
  const hasSources = allowedSources.length > 0;
  const allowed = hasSources
    ? allowedSources.map((s, i) => `[${i + 1}] ${s.title} — ${s.url}`).join("\n")
    : "(none retrieved)";
  const sourcingRules = hasSources
    ? [
        "Sourcing rules — this is what separates Clarisse from an AI writing from memory. Follow them strictly:",
        "- Cite ONLY from the allowed list below. Copy each URL exactly. NEVER invent a URL, outlet, or headline.",
        "- Every node whose label is FACT or DISPUTED MUST carry at least one source from the list. Do not leave a factual node's sources empty when a relevant article exists — find the closest supporting article and cite it.",
        "- For PREDICTION or BACKGROUND nodes, attach a source when one genuinely supports the claim; otherwise use [].",
        "- Prefer grounding a claim in a real article over stating it from general knowledge. If nothing in the list supports a claim, weaken the claim or lower its confidence rather than asserting it unsourced.",
        `Allowed sources:\n${allowed}`,
      ].join("\n")
    : // 取得ゼロのときだけ空を許す（捏造で埋めさせない）。
      'No sources were retrieved by web search, so use [] for every "sources" array. Do NOT invent URLs, outlets, or headlines to fill them.';
  return [
    `Turn the research below into a causal map for this topic.`,
    `Topic: ${request.topic}`,
    `Produce ${request.causeCount} top-level causes and ${request.futureCount} top-level outlooks.`,
    `Research briefing:\n${researchBrief}`,
    sourcingRules,
  ].join("\n\n");
}

/**
 * 制約デコード（`output_config` の JSON schema）を使わない実装向けに、出力形状を prompt で明示する指示。
 *
 * 出典つきスキーマ（{@link SOURCED_ISSUE_DRAFT_JSON_SCHEMA}）は巨大でグラミナが上限を超えるため、
 * サーバ側の構造化出力に頼れない。代わりにこの指示でプロパティ名と形をモデルへ直接伝え、返ってきた
 * JSON は取り込み側で zod 検証する（形の強制はデコードではなく検証で担保する）。
 */
export const SOURCED_DRAFT_JSON_INSTRUCTION = `Output ONLY one JSON object and nothing else — no prose before or after, no markdown code fences. It must conform exactly to this JSON Schema: use the exact property names, include every required property, and use the enum values verbatim.

${JSON.stringify(SOURCED_ISSUE_DRAFT_JSON_SCHEMA)}`;

/**
 * 生成条件を 1 通のユーザーメッセージへ組み立てる（出典なしの単発生成向け）。
 * @param request - 生成条件（{@link IssueDraftRequest}）。
 * @returns モデルへ渡す本文。
 */
export function buildIssueDraftPrompt(request: IssueDraftRequest): string {
  const lines = [
    `Topic: ${request.topic}`,
    `Produce ${request.causeCount} top-level causes and ${request.futureCount} top-level outlooks.`,
  ];
  if (request.context) {
    lines.push(`Additional context from the editor:\n${request.context}`);
  }
  return lines.join("\n\n");
}
