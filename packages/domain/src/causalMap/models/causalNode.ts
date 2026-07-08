import type { I18nText } from "@clarisse/i18n";

/**
 * 因果ノードの役割。cause=原因 / focus=注目の出来事 / future=帰結・予測。
 */
export type NodeRole = "cause" | "focus" | "future";

/**
 * 因果マップのノード（原因・注目・帰結）。
 * @property id 一意な ID。
 * @property issueId 所属イシューの ID。
 * @property role ノードの役割（{@link NodeRole}）。
 * @property kindCode 種別コード。
 * @property kindLabel 種別ラベル（{@link I18nText}）。
 * @property title 見出し（{@link I18nText}）。
 * @property description 説明（{@link I18nText}）。
 * @property confidence 確信度（0–100）。
 * @property isContested 論争含みか（諸説あり）。
 * @property thumbUrl サムネイル URL。
 * @property sortOrder 表示順。
 */
export interface CausalNode {
  id: string;
  issueId: string;
  role: NodeRole;
  kindCode?: string | null;
  kindLabel?: I18nText | null;
  title: I18nText;
  description?: I18nText | null;
  confidence?: number | null;
  isContested: boolean;
  thumbUrl?: string | null;
  sortOrder?: number | null;
}
