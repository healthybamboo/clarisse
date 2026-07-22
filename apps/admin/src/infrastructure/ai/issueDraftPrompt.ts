// 下書き生成のプロンプト。プロバイダ非依存なので 1 箇所に置き、各アダプタが同じ文面を使う
// （プロバイダを変えても「何を作らせているか」が変わらないようにする＝比較の条件を揃える）。
import type { IssueDraftRequest } from "../../application/ports/issueDraftGenerator.ts";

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
 * 生成条件を 1 通のユーザーメッセージへ組み立てる。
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
