import type { I18nText } from "@clarisse/i18n";
import { InvalidSourceError } from "../../errors";
import { ValueObjectBase } from "../../kernel";

/**
 * 因果ノードの主張を裏づける出典（実在記事への参照）。
 *
 * ディープリサーチで見つけた「どの記事がこの点についてどう述べているか」を保持する。
 * `outlet`・`title` は外部媒体の事実（原文ママの文字列）、`note` は「なぜこの節の根拠に
 * なるか」の Clarisse 側の要約なので {@link I18nText}（配信時にロケール解決される）。
 * `imageUrl` は記事の代表画像（og:image）で、**取れないことが普通にある**ので任意。
 * 画像の有無は出典としての妥当性に関係しないため {@link isValid} では見ない。
 * ID を持たない値オブジェクトなので {@link ValueObjectBase} を継承する。
 */
export class Source extends ValueObjectBase {
  /** 媒体名（外部の実在媒体。例 `"Reuters"`）。 */
  readonly outlet: string;
  /** 記事見出し（外部記事の見出し。原文ママ）。 */
  readonly title: string;
  /** 記事 URL（http/https）。 */
  readonly url: string;
  /** 要点（この節の根拠になる理由。{@link I18nText}）。 */
  readonly note: I18nText;
  /** 記事の代表画像（og:image）の絶対 URL。取得できていなければ `null`。 */
  readonly imageUrl: string | null;

  /**
   * 検証せずに包む。妥当性は {@link isValid} で確認する（再帰的検証のため構築は失敗しない）。
   * 境界で確実に弾きたい場合は {@link of} を使う。
   * @param params - 生成パラメータ。
   * @param params.outlet - 媒体名。
   * @param params.title - 記事見出し。
   * @param params.url - 記事 URL（http/https）。
   * @param params.note - 要点（{@link I18nText}）。
   * @param params.imageUrl - 記事の代表画像（og:image）。無ければ `null`（既定）。
   */
  constructor(params: {
    outlet: string;
    title: string;
    url: string;
    note: I18nText;
    imageUrl?: string | null;
  }) {
    super();
    this.outlet = params.outlet;
    this.title = params.title;
    this.url = params.url;
    this.note = params.note;
    this.imageUrl = params.imageUrl ?? null;
  }

  /**
   * 媒体名・見出し・要点(EN) が非空で、URL が http/https の絶対 URL かを判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return (
      this.outlet.length > 0 &&
      this.title.length > 0 &&
      this.note.en.length > 0 &&
      Source.isHttpUrl(this.url)
    );
  }

  /**
   * 文字列が http/https の絶対 URL かを判定する。
   * @param value - 判定対象の文字列。
   * @returns http/https の絶対 URL なら `true`。
   */
  private static isHttpUrl(value: string): boolean {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  /**
   * 検証済みの {@link Source} を生成する（不正なら送出）。
   * @param params - 生成パラメータ（{@link Source} のコンストラクタと同じ）。
   * @returns 検証済みの {@link Source}。
   * @throws {InvalidSourceError} 媒体名・見出し・要点(EN) が空、または URL が http/https でない場合。
   */
  static of(params: {
    outlet: string;
    title: string;
    url: string;
    note: I18nText;
    imageUrl?: string | null;
  }): Source {
    const source = new Source(params);
    if (!source.isValid()) {
      throw new InvalidSourceError(
        "outlet/title/note.en must be non-empty and url must be http(s)",
        params,
      );
    }
    return source;
  }
}
