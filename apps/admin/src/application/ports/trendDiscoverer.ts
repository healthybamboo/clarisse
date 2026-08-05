// いま話題になっているニュースの主題を Web 検索で拾うためのポート。消費側 admin の application 層に
// 契約を置き、infrastructure（Web 検索対応の AI アダプタ）が実装する（依存性逆転）。
// 「今のトレンド」はライブ Web 検索が要るので、実装は web_search を持つプロバイダに限る。
import type { RegionCode } from "@clarisse/domain";
import type { AiEffort } from "../usecases/aiSettings/aiEffort.ts";

/**
 * トレンドを探す国/地域。
 *
 * これを渡さないと、検索は英語圏の世界ニュースに偏る（英語で検索すれば英語の記事しか出ない）。
 * 国内ニュースを拾わせるには「どの国のニュースか」を明示する必要がある。
 * @property code - 地域コード（{@link RegionCode}）。実装は検索する言語をここから決める。
 * @property name - 表示名（EN）。プロンプトに出す国名。
 */
export interface TrendRegion {
  code: RegionCode;
  name: string;
}

/**
 * 発見したトレンドの候補 1 件（ID なし・下書き生成の主題に使う）。
 * @property headline - 主題の見出し（短い 1 行。生成の topic に渡す）。
 * @property summary - 要点（なぜ今話題か・背景。生成の context に渡す）。
 * @property occurredOn - その出来事が起きた/動いた日（`YYYY-MM-DD`）。分からなければ `null`。
 *   **中心に据えるニュースが古くないこと**を消費側が機械的に確かめるために持たせる。
 * @property category - AI が選んだカテゴリの表示名（{@link TrendDiscoveryRequest.categories} の
 *   いずれか）。選べなかった・返さなかったなら `null`。**ID ではなく名前**なので、消費側で
 *   登録済みカテゴリへ照合してから使う。
 */
export interface TrendCandidate {
  headline: string;
  summary: string;
  occurredOn: string | null;
  category: string | null;
}

/**
 * トレンド発見の条件。
 * @property model - 使用するモデル ID（設定画面で選んだもの）。
 * @property effort - 思考の深さ（{@link AiEffort}）。`null` なら実装は effort を渡さない
 *   （モデルが非対応なので送るとエラーになる）。
 * @property count - 拾う候補数の目安。
 * @property focus - 探す分野を絞る手掛かり（カテゴリの表示名など。例 `Technology`）。`null` なら
 *   分野を限定せず「いま話題のニュース」全般から拾う。
 * @property asOfIso - 「いま」の時刻（ISO 8601 UTC）。モデルは自分が今日の日付を知らないので、
 *   基準日を明示して渡す（渡さないと学習時点の古いニュースを「いまの話題」として返してくる）。
 * @property withinDays - 中心に据えてよい新しさ（日数）。この範囲より古い出来事は拾わせない。
 * @property categories - 候補に付けさせるカテゴリの選択肢（登録済みカテゴリの表示名）。実装は
 *   この一覧の中からだけ選ばせる（勝手なカテゴリ名を作らせない）。空配列なら分類させない。
 * @property region - 探す国/地域（{@link TrendRegion}）。`null` なら国を限定せず国際ニュースを拾う。
 */
export interface TrendDiscoveryRequest {
  model: string;
  effort: AiEffort | null;
  count: number;
  focus: string | null;
  asOfIso: string;
  withinDays: number;
  categories: readonly string[];
  region: TrendRegion | null;
}

/**
 * トレンド発見 1 回ぶんの結果。
 *
 * **候補だけでなく「web 検索が実際に何件の出典を拾ったか」を返す**。候補が 0 件で終わったとき、
 * それがモデルの判断（該当する話題が無い）なのか検索経路の不調（検索が空）なのかは、候補の数だけ
 * では区別できないため。
 * @property candidates - AI が返した候補（{@link TrendCandidate}）。0 件でもよい。新しい/話題性の高い順。
 * @property sourceCount - Phase A の web 検索が拾った実在ソースの数。**0 は「検索が結果を返して
 *   いない」**を意味する。検索の実件数を把握できない実装は `null`（＝不明）を返す。
 */
export interface TrendDiscovery {
  candidates: TrendCandidate[];
  sourceCount: number | null;
}

/**
 * いま話題のニュース主題を Web 検索で拾う契約。実装は infrastructure（web_search 対応の AI）に置く。
 */
export interface TrendDiscoverer {
  /**
   * いま話題の主題候補を拾う。
   * @param request - 発見の条件（{@link TrendDiscoveryRequest}）。
   * @returns 候補と検索の実績（{@link TrendDiscovery}）。
   * @throws {Error} Web 検索や整形に失敗した場合。
   */
  discover(request: TrendDiscoveryRequest): Promise<TrendDiscovery>;
}
