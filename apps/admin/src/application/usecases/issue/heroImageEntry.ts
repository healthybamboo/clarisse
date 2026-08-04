// 画像一覧 1 行ぶんの読み取り DTO。
//
// 一覧のために Issue 集約を組み立てない。集約の復元は因果マップの近傍グラフまで引くので、記事の数だけ
// クエリが増える——「どの記事がどの画像を持っているか」を見るだけの画面には重すぎる。ここは必要な
// 列だけを読む専用の形にする。

import type { ImageProvenance, PublishStatus } from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";

/**
 * 記事に設定されているヘッダー画像 1 件。
 * @property issueId - 紐づくニュース（Issue）の ID。
 * @property issueTitle - 紐づくニュースの見出し（{@link I18nText}）。
 * @property issueStatus - 紐づくニュースの公開状態（{@link PublishStatus}）。公開済みの記事に
 *   出ている画像かどうかが一覧で分かるように持つ。
 * @property url - 画像の公開 URL（保持している場所そのもの）。
 * @property provenance - 画像の出所種別（{@link ImageProvenance}）。AI 生成でなければ `null`。
 */
export interface HeroImageEntry {
  issueId: string;
  issueTitle: I18nText;
  issueStatus: PublishStatus;
  url: string;
  provenance: ImageProvenance | null;
}
