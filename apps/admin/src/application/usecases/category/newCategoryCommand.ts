// ユースケースの入力契約（コマンド）。境界検証は interface 層（zod）が担い、ユースケースは
// この「検証済み・型付き」コマンドだけを受け取る（生入力 unknown を受けない）。型は domain の
// enum と i18n の I18nText を使うプレーンな DTO（VO ではなく素の値）。
import type { PublishStatus } from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";

/**
 * Category（記事カテゴリ）の作成/更新でユースケースが受け取る検証済みコマンド。
 * @property id - カテゴリ ID（UUID 文字列）。
 * @property slug - URL slug（許可形の検証は VO `Slug` が担う）。
 * @property name - 表示名（{@link I18nText}）。
 * @property colorToken - テーマのカラートークン名（例 `--cat-econ`）。
 * @property status - 公開状態（{@link PublishStatus}）。
 */
export interface NewCategoryCommand {
  id: string;
  slug: string;
  name: I18nText;
  colorToken: string;
  status: PublishStatus;
}
