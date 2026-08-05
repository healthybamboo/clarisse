// Node 専用: Claude Agent SDK 経由で web 検索する {@link WebResearcher} 実装。
// サブスク（Pro/Max）の OAuth トークンでは Messages API のサーバツール web_search が実結果を返さない
// （課金枠が無い）。Agent SDK は同梱の Claude Code バイナリを子プロセスで起動し、その WebSearch は
// サブスクの利用枠で走るため、この経路でだけ実在ソースを取得できる。
//
// 制約: Agent SDK は検索結果 URL を構造化して返さない（最終テキストのみ）。そこでリサーチプロンプトに
// 番号付き Sources リストを書かせ、本文から URL を {@link parseSourcesFromText} で抽出する。
//
// デプロイ: 実行イメージは glibc（node:22-slim）＝同梱バイナリが動く。書込可能な一時ディレクトリ
// （CLAUDE_CONFIG_DIR / cwd）が要る。admin は Vite バンドルなので、このパッケージは vite の external に
// 指定してバンドルから除外する（同梱バイナリを node_modules から解決させる）。
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { logAiCallError } from "../aiErrorLog.ts";
import { withoutAggregators } from "./sourcePolicy.ts";
import { parseSourcesFromText } from "./sourceTextParser.ts";
import type { WebResearcher, WebResearchRequest, WebResearchResult } from "./webResearcher.ts";

/** 子プロセス（Claude Code バイナリ）の設定・作業ディレクトリの親。エフェメラルな /tmp 配下に置く。 */
const AGENT_ROOT = join(tmpdir(), "clarisse-agent");
/** Agent SDK の設定ディレクトリ（セッション記録の書き込み先。ホーム汚染を避けるため /tmp に固定）。 */
const CONFIG_DIR = join(AGENT_ROOT, "config");
/** 子プロセスの作業ディレクトリ（ファイル I/O は許可しないが cwd は要る）。 */
const WORK_DIR = join(AGENT_ROOT, "work");

/**
 * 子プロセスに渡す環境変数を組み立てる。
 *
 * 認証の precedence 上、`ANTHROPIC_API_KEY`/`ANTHROPIC_AUTH_TOKEN` は OAuth トークンより優先される。
 * サブスク経路を確実にするため、親プロセスにそれらが在っても子には渡さず除去し、`CLAUDE_CODE_OAUTH_TOKEN`
 * を明示する。設定/メモリの自動読み込みも無効化してエフェメラルに走らせる。
 * @param oauthToken - サブスクの OAuth トークン（`claude setup-token` 由来）。
 * @returns 子プロセス用の環境変数（{@link Record}）。
 */
function buildChildEnv(oauthToken: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;
  env.CLAUDE_CODE_OAUTH_TOKEN = oauthToken;
  env.CLAUDE_CODE_DISABLE_AUTO_MEMORY = "1";
  env.CLAUDE_CONFIG_DIR = CONFIG_DIR;
  return env;
}

/**
 * Claude Agent SDK を使った {@link WebResearcher}。
 *
 * `query()` を WebSearch/WebFetch だけに絞り（`permissionMode: "dontAsk"`・`settingSources: []` で
 * リポジトリ設定やファイル I/O を持ち込まない）、サブスクの OAuth トークンで認証して走らせる。
 * 最終テキストをブリーフとし、本文の Sources リストから URL を抽出して返す。
 */
export class AgentSdkWebResearcher implements WebResearcher {
  /**
   * @param oauthToken - サブスクの OAuth トークン（Bearer 認証に使う）。
   */
  constructor(private readonly oauthToken: string) {}

  /**
   * Agent SDK の WebSearch で主題を調べ、出典つきブリーフと実在ソースを返す。
   * @param request - リサーチの依頼（{@link WebResearchRequest}）。
   * @returns ブリーフと、本文から抽出した実在ソース（{@link WebResearchResult}）。
   * @throws {Error} セッションが失敗で終わった・応答が空だった場合。
   */
  async research(request: WebResearchRequest): Promise<WebResearchResult> {
    mkdirSync(CONFIG_DIR, { recursive: true });
    mkdirSync(WORK_DIR, { recursive: true });

    const prompt = `${request.systemPrompt}\n\n---\n\n${request.userPrompt}`;
    const assistantTexts: string[] = [];
    let finalText = "";

    try {
      for await (const message of query({
        prompt,
        options: {
          allowedTools: ["WebSearch", "WebFetch"],
          permissionMode: "dontAsk",
          settingSources: [],
          cwd: WORK_DIR,
          env: buildChildEnv(this.oauthToken),
          maxTurns: request.maxSearches * 2 + 4,
        },
      })) {
        if (message.type === "assistant") {
          for (const block of message.message.content) {
            if (block.type === "text") assistantTexts.push(block.text);
          }
        } else if (message.type === "result") {
          if (message.subtype !== "success") {
            throw new Error(`AI のリサーチが失敗しました（${message.subtype}）。`);
          }
          finalText = message.result;
        }
      }
    } catch (error) {
      logAiCallError("web-research:agent-sdk", error);
      throw error;
    }

    const brief = (finalText || assistantTexts.join("\n")).trim();
    if (brief.length === 0) {
      throw new Error("AI のリサーチ応答が空でした。");
    }
    // ポータルの転載は原典ではないので引用候補から外す（Messages API 経路と同じ扱い）。
    return { brief, sources: withoutAggregators(parseSourcesFromText(brief)) };
  }
}
