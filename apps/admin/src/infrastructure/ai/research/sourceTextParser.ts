// Agent SDK 経路のための、ブリーフ本文からの出典抽出（純粋・I/O なし）。
// Agent SDK は web 検索結果の URL を構造化して返さない（最終テキストしか取れない）。そこでリサーチ
// プロンプトに番号付き Sources リスト（[n] OUTLET — "HEADLINE" — URL）を書かせ、その本文から
// URL と見出しを機械的に拾う。Messages API 経路（検索結果ブロックから厳密に拾える）の代替。
import type { ResearchedSource } from "./webResearcher.ts";

/** 本文から URL を拾う正規表現。閉じ括弧・引用符・空白より前までを URL とみなす。 */
const URL_PATTERN = /https?:\/\/[^\s<>"')\]}]+/g;

/** URL 末尾に紛れ込みがちな句読点（Sources 行の区切りや文末）。取り込まないよう削る。 */
const TRAILING_PUNCTUATION = /[.,;:—–-]+$/;

/**
 * URL 末尾の句読点を削って正規化する。
 * @param raw - 本文から切り出した URL 候補。
 * @returns 末尾の句読点を除いた URL。
 */
function trimUrl(raw: string): string {
  return raw.replace(TRAILING_PUNCTUATION, "");
}

/**
 * URL を含む行から見出し（引用符で囲まれた文字列）を拾う。無ければ空文字。
 * @param line - URL を含む 1 行。
 * @returns 引用符内の見出し。見つからなければ空文字。
 */
function titleFromLine(line: string): string {
  const quoted = line.match(/[“"']([^”"']+)[”"']/);
  return quoted ? quoted[1].trim() : "";
}

/**
 * リサーチのブリーフ本文から実在ソース（URL＋見出し）を抽出する。
 *
 * 番号付き Sources リストを主に想定するが、本文中に散在する URL も拾えるよう行ベースで走査する。
 * URL で重複排除し（初出順・先勝ち）、見出しは同じ行の引用符内から拾う（無ければ空）。
 * @param text - モデルが返したブリーフ本文。
 * @returns URL がユニークな実在ソースの配列（{@link ResearchedSource}）。URL が無ければ空配列。
 */
export function parseSourcesFromText(text: string): ResearchedSource[] {
  const seen = new Set<string>();
  const sources: ResearchedSource[] = [];
  for (const line of text.split("\n")) {
    const matches = line.match(URL_PATTERN);
    if (!matches) continue;
    const title = titleFromLine(line);
    for (const raw of matches) {
      const url = trimUrl(raw);
      if (url.length === 0 || seen.has(url)) continue;
      seen.add(url);
      sources.push({ url, title });
    }
  }
  return sources;
}
