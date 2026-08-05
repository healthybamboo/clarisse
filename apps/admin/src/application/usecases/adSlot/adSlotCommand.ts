import type { AdSlotKey, AdSlotMode } from "@clarisse/domain";

/**
 * 広告枠設定を保存するときの検証済みコマンド（画面の入力そのもの）。
 * @property key - 枠の位置。
 * @property mode - 何を出すか。
 * @property imageUrl - 直販バナーの画像 URL。未入力なら空文字。
 * @property linkUrl - 直販バナーの遷移先 URL。未入力なら空文字。
 * @property advertiser - 広告主の表示名。未入力なら空文字。
 * @property alt - 画像の代替テキスト。未入力なら空文字。
 * @property note - 運用メモ。
 */
export interface AdSlotCommand {
  key: AdSlotKey;
  mode: AdSlotMode;
  imageUrl: string;
  linkUrl: string;
  advertiser: string;
  alt: string;
  note: string;
}
