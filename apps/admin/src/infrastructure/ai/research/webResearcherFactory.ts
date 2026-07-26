// 資格情報の種類から適切な {@link WebResearcher} を選ぶファクトリ。
// 生成器レジストリはキー解決後にこれを呼び、経路を意識せず research を委譲できる researcher を得る。
import { isSubscriptionToken } from "../anthropic/anthropicClient.ts";
import { AgentSdkWebResearcher } from "./agentSdkWebResearcher.ts";
import { MessagesApiWebResearcher } from "./messagesApiWebResearcher.ts";
import type { WebResearcher } from "./webResearcher.ts";

/**
 * 資格情報に応じた {@link WebResearcher} を作る。
 *
 * サブスクの OAuth トークンは Messages API のサーバツール web_search が実結果を返さないため
 * {@link AgentSdkWebResearcher}（Agent SDK 経由、サブスク枠で検索が走る）を使う。従量課金 API キーは
 * サーバツールが厳密な検索結果を返すので {@link MessagesApiWebResearcher} を使う。
 * @param credential - Anthropic の API キー または サブスクの OAuth トークン。
 * @returns 資格情報に合った {@link WebResearcher}。
 */
export function createWebResearcher(credential: string): WebResearcher {
  return isSubscriptionToken(credential)
    ? new AgentSdkWebResearcher(credential)
    : new MessagesApiWebResearcher(credential);
}
