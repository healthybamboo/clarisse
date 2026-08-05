import type { I18nText } from "@clarisse/i18n";

/**
 * ランキング 1 件（配信用に解決済み）。
 *
 * 実際の閲覧実績から作る「いま読まれている」の 1 行。**admin 内だけの表現**なので domain には
 * 置かない（reader は配信済みの `v_ranking_entry` を読むだけ）。
 * @property topicId - 記事（Issue）の ID。導線に使う。
 * @property rank - 順位（1 始まり・連番）。
 * @property title - 見出し（{@link I18nText}）。配信時に JSON へ焼き込む。
 * @property sourceName - 出典・区分ラベル（当面はカテゴリ名）。無ければ `null`。
 * @property visits - 集計した訪問数。**配信はしない**（順位の根拠として画面・記録に出す）。
 */
export interface RankedTopic {
  topicId: string;
  rank: number;
  title: I18nText;
  sourceName: I18nText | null;
  visits: number;
}
