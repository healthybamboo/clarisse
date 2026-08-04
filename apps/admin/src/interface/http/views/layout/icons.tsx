import type { ReactNode } from "react";

// admin コンソールのラインアイコン群（design/pc/admin の SVG を移植）。
// 純粋な表示部品なので責務名のモジュールに集約する（1 アイコン 1 ファイルにはしない）。
// すべて 24x24 の viewBox・currentColor の線画で、サイズは CSS 側（.nav a svg / .btn svg）が決める。
// 意味はラベル文字が担うので装飾扱い（aria-hidden）にする。

/**
 * ラインアイコンの共通ラッパ（装飾用の `<svg>`）。
 *
 * `aria-hidden` を 1 箇所に集約し、各アイコンはパスだけを持つ。
 * @param props.children - 描画する図形（path/rect/circle）。
 * @param props.strokeWidth - 線の太さ。既定は 1.7（ナビ用）。
 * @param props.size - 明示的な描画サイズ（px）。省略時は CSS に委ねる。
 * @returns 装飾用の SVG 要素。
 */
function LineIcon({
  children,
  strokeWidth = 1.7,
  size,
}: {
  children: ReactNode;
  strokeWidth?: number;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/**
 * ダッシュボード（タイル）アイコン。
 * @returns SVG 要素。
 */
export function DashboardIcon() {
  return (
    <LineIcon>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </LineIcon>
  );
}

/**
 * コンテンツ（記事束）アイコン。
 * @returns SVG 要素。
 */
export function ContentIcon() {
  return (
    <LineIcon>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" strokeLinecap="round" />
    </LineIcon>
  );
}

/**
 * 要確認（警告三角）アイコン。
 * @returns SVG 要素。
 */
export function AlertIcon() {
  return (
    <LineIcon>
      <path d="M12 3l9 16H3z" strokeLinejoin="round" />
      <path d="M12 10v4" strokeLinecap="round" />
      <circle cx="12" cy="16.6" r=".6" fill="currentColor" stroke="none" />
    </LineIcon>
  );
}

/**
 * 自動レビュー（盾＋チェック）アイコン。
 * @returns SVG 要素。
 */
export function ShieldCheckIcon() {
  return (
    <LineIcon>
      <path d="M12 3l7 3v5c0 4-3 7-7 8-4-1-7-4-7-8V6z" strokeLinejoin="round" />
      <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </LineIcon>
  );
}

/**
 * リージョン（地球）アイコン。
 * @returns SVG 要素。
 */
export function GlobeIcon() {
  return (
    <LineIcon>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.5 2.5 15 0 18M12 3c-2.5 2.5-2.5 15 0 18" strokeLinecap="round" />
    </LineIcon>
  );
}

/**
 * 画像（写真）アイコン。
 * @returns SVG 要素。
 */
export function ImageIcon() {
  return (
    <LineIcon>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M4 17l4.5-4.5 3.5 3.5 3-2.5L20 17" strokeLinecap="round" strokeLinejoin="round" />
    </LineIcon>
  );
}

/**
 * 媒体（紙面）アイコン。
 * @returns SVG 要素。
 */
export function OutletIcon() {
  return (
    <LineIcon>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 9h6M7 13h10M7 16h7" strokeLinecap="round" />
    </LineIcon>
  );
}

/**
 * カテゴリ（タグ）アイコン。
 * @returns SVG 要素。
 */
export function TagIcon() {
  return (
    <LineIcon>
      <path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9-9-9Z" strokeLinejoin="round" />
      <circle cx="7.5" cy="7.5" r="1.5" />
    </LineIcon>
  );
}

/**
 * 通知（ベル）アイコン。
 * @returns SVG 要素。
 */
export function BellIcon() {
  return (
    <LineIcon>
      <path
        d="M6 9a6 6 0 1112 0c0 6 2.5 6.5 2.5 8.5H3.5C3.5 15.5 6 15 6 9z"
        strokeLinejoin="round"
      />
      <path d="M10 20.5a2 2 0 004 0" strokeLinecap="round" />
    </LineIcon>
  );
}

/**
 * 広告（スピーカー）アイコン。
 * @returns SVG 要素。
 */
export function SpeakerIcon() {
  return (
    <LineIcon>
      <path d="M3 11v2a1 1 0 001 1h3l5 4V6L7 10H4a1 1 0 00-1 1z" strokeLinejoin="round" />
      <path d="M16 9a4 4 0 010 6" strokeLinecap="round" />
    </LineIcon>
  );
}

/**
 * アナリティクス（棒グラフ）アイコン。
 * @returns SVG 要素。
 */
export function ChartIcon() {
  return (
    <LineIcon>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" strokeLinecap="round" />
    </LineIcon>
  );
}

/**
 * AI（きらめき）アイコン。生成・AI 設定の導線に使う。
 * @returns SVG 要素。
 */
export function SparkIcon() {
  return (
    <LineIcon>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" strokeLinejoin="round" />
      <path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z" strokeLinejoin="round" />
    </LineIcon>
  );
}

/**
 * 生成ジョブ（時計）アイコン。バックグラウンド実行の待ち行列を表す。
 * @returns SVG 要素。
 */
export function JobsIcon() {
  return (
    <LineIcon>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" strokeLinecap="round" strokeLinejoin="round" />
    </LineIcon>
  );
}

/**
 * スケジュール（カレンダー）アイコン。定期実行の設定を表す。
 * @returns SVG 要素。
 */
export function CalendarIcon() {
  return (
    <LineIcon>
      <rect x="3.5" y="5.5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3.5v4M16 3.5v4" strokeLinecap="round" />
    </LineIcon>
  );
}

/**
 * 追加（プラス）アイコン。ボタン用に線を太くする。
 * @returns SVG 要素。
 */
export function PlusIcon() {
  return (
    <LineIcon strokeWidth={2}>
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </LineIcon>
  );
}

/**
 * 検索（虫めがね）アイコン。
 * @returns SVG 要素。
 */
export function SearchIcon() {
  return (
    <LineIcon strokeWidth={2} size={14}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
    </LineIcon>
  );
}

/**
 * Clarisse のロゴマーク（炎）。サイドバーのブランド行に置く。
 * @returns SVG 要素。
 */
export function BrandMark() {
  return (
    <svg width="26" height="22" viewBox="-78 -70 140 122" fill="none" role="img">
      <title>Clarisse</title>
      <defs>
        <linearGradient id="clarisseMark" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#C8431F" />
          <stop offset="1" stopColor="#F2A35E" />
        </linearGradient>
      </defs>
      <path
        d="M50 -42 C18 -64 -22 -64 -50 -36 C-72 -12 -72 26 -52 50"
        fill="none"
        stroke="url(#clarisseMark)"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <path
        d="M36 -26 C12 -44 -18 -42 -36 -22 C-52 -2 -50 28 -34 44"
        fill="none"
        stroke="#E7E4DA"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <path
        d="M-8 -4 L-8 18 M0 -5 L0 18 M8 -4 L8 18"
        stroke="#E7E4DA"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
