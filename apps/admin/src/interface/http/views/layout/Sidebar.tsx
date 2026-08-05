import type { ReactNode } from "react";
import {
  AlertIcon,
  BellIcon,
  BrandMark,
  CalendarIcon,
  ChartIcon,
  ContentIcon,
  DashboardIcon,
  GlobeIcon,
  ImageIcon,
  JobsIcon,
  OutletIcon,
  ShieldCheckIcon,
  SparkIcon,
  SpeakerIcon,
  TagIcon,
} from "./icons.tsx";

/**
 * サイドバーで現在地としてハイライトする画面の識別子。
 *
 * 実データを持つ画面だけを列挙する（要確認・自動レビューは準備中なので現在地を持たない）。
 */
export type NavKey =
  | "dashboard"
  | "issues"
  | "jobs"
  | "schedule"
  | "pipeline"
  | "regions"
  | "outlets"
  | "categories"
  | "images"
  | "aiSettings"
  | "notifications"
  | "analytics"
  | "ads";

/**
 * サイドバーに渡す表示情報。
 * @property current ハイライトする現在地。
 * @property draftCount 下書き件数バッジ。未指定・`0` なら出さない。
 */
export interface SidebarProps {
  current: NavKey;
  draftCount?: number;
}

/**
 * 有効なナビゲーション項目 1 行。
 * @param props.href - 遷移先。
 * @param props.icon - 行頭アイコン。
 * @param props.label - 表示名。
 * @param props.on - 現在地なら `true`。
 * @param props.count - 右端に出す件数バッジ。`undefined` なら出さない。
 * @param props.countLabel - バッジが何の件数かを示す説明（`title` = ツールチップ）。バッジは数字
 *   しか出さないので、説明が無いと何の数か分からない。`aria-label` は素の `span` では公開されない
 *   ので使わない（`title` は説明として読み上げられる）。
 * @returns ナビゲーションリンク要素。
 */
function NavItem({
  href,
  icon,
  label,
  on,
  count,
  countLabel,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  on: boolean;
  count?: number;
  countLabel?: string;
}) {
  return (
    <a className={on ? "on" : undefined} href={href} aria-current={on ? "page" : undefined}>
      {icon}
      <span className="lbl">{label}</span>
      {count === undefined ? null : (
        <span className="count" title={countLabel}>
          {count.toLocaleString("en-US")}
        </span>
      )}
    </a>
  );
}

/**
 * 未実装（準備中）のナビゲーション項目 1 行。リンクにせず現在地も取らない。
 * @param props.icon - 行頭アイコン。
 * @param props.label - 表示名。
 * @returns 非リンクのナビゲーション要素。
 */
function SoonItem({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <span className="soon">
      {icon}
      <span className="lbl">{label}</span>
      <span className="soon-tag">準備中</span>
    </span>
  );
}

/**
 * admin コンソールの左サイドバー（全画面共通の IA）。
 *
 * 実データを持つ画面はリンク、データモデルが未整備の画面は「準備中」として非リンクで並べる
 * （モック `design/pc/admin` の IA をそのまま保ちつつ、動かない導線を作らないため）。
 *
 * 「コンテンツ」の件数バッジは**下書きの件数**を出す（総件数ではない）。丸みのあるバッジは通知として
 * 読まれるので、増える一方の総件数を入れると常時点いたまま意味を持たない。0 件なら出さない。
 * @param props - 現在地と件数（{@link SidebarProps}）。
 * @returns サイドバーの React 要素。
 */
export function Sidebar({ current, draftCount }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <BrandMark />
        <span className="wm">Clarisse</span>
        <span className="env">CONSOLE</span>
      </div>
      <nav className="nav" aria-label="admin">
        <div className="grp">運用</div>
        <NavItem
          href="/"
          icon={<DashboardIcon />}
          label="ダッシュボード"
          on={current === "dashboard"}
        />
        <NavItem
          href="/issues"
          icon={<ContentIcon />}
          label="コンテンツ"
          on={current === "issues"}
          count={draftCount !== undefined && draftCount > 0 ? draftCount : undefined}
          countLabel={draftCount === undefined ? undefined : `下書き ${draftCount} 件`}
        />
        <SoonItem icon={<AlertIcon />} label="要確認" />
        <div className="grp">自動化</div>
        <NavItem href="/jobs" icon={<JobsIcon />} label="生成ジョブ" on={current === "jobs"} />
        <NavItem
          href="/settings/schedule"
          icon={<CalendarIcon />}
          label="スケジュール"
          on={current === "schedule"}
        />
        <NavItem
          href="/settings/pipeline"
          icon={<ShieldCheckIcon />}
          label="自動レビュー"
          on={current === "pipeline"}
        />
        <div className="grp">カタログ</div>
        <NavItem
          href="/regions"
          icon={<GlobeIcon />}
          label="リージョン"
          on={current === "regions"}
        />
        <NavItem href="/outlets" icon={<OutletIcon />} label="媒体" on={current === "outlets"} />
        <NavItem href="/images" icon={<ImageIcon />} label="画像" on={current === "images"} />
        <NavItem
          href="/categories"
          icon={<TagIcon />}
          label="カテゴリ"
          on={current === "categories"}
        />
        <div className="grp">設定</div>
        <NavItem
          href="/settings/ai"
          icon={<SparkIcon />}
          label="AI 設定"
          on={current === "aiSettings"}
        />
        <NavItem
          href="/settings/notifications"
          icon={<BellIcon />}
          label="通知"
          on={current === "notifications"}
        />
        <div className="grp">その他</div>
        <NavItem href="/settings/ads" icon={<SpeakerIcon />} label="広告" on={current === "ads"} />
        {/* 数字は Cloudflare が持っているので、admin では画面を作らず**ダッシュボードへ送るだけ**。
            /analytics が環境ごとの遷移先を解決する（未設定なら理由を出す）。 */}
        <NavItem
          href="/analytics"
          icon={<ChartIcon />}
          label="アナリティクス"
          on={current === "analytics"}
        />
      </nav>
    </aside>
  );
}
