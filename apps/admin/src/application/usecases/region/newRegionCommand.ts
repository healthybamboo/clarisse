// ユースケースの入力契約（コマンド）。境界検証は interface 層（zod）が担い、ユースケースは
// この「検証済み・型付き」コマンドだけを受け取る（生入力 unknown を受けない）。型は domain の
// enum と i18n の I18nText を使うプレーンな DTO（VO ではなく素の値）。
import type { RegionCode } from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";

/**
 * Region（配信国/地域）の作成/更新でユースケースが受け取る検証済みコマンド。
 * @property id - 地域 ID（UUID 文字列）。
 * @property code - 地域コード（{@link RegionCode}）。
 * @property name - 表示名（{@link I18nText}）。
 */
export interface NewRegionCommand {
  id: string;
  code: RegionCode;
  name: I18nText;
}
