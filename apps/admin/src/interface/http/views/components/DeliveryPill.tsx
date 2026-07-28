import {
  DeliveryState,
  type DeliveryStatus,
} from "../../../../application/delivery/deliveryStatus.ts";
import {
  DELIVERY_STATE_HINTS,
  DELIVERY_STATE_LABELS,
  DELIVERY_STATE_PILL,
} from "../domainLabels.ts";

/**
 * ISO 8601 の時刻を admin 表示用（`YYYY-MM-DD HH:mm`）に整える。
 * @param iso - ISO 8601 UTC の時刻。未設定なら `null`。
 * @returns 整形済み文字列。未設定なら `—`。
 */
function formatDateTime(iso: string | null): string {
  if (iso === null) return "—";
  return iso.replace("T", " ").slice(0, 16);
}

/**
 * バッジにマウスを載せたときに出す説明文（状態の理由と根拠の時刻）。
 * @param delivery - 表示する配信状態。
 * @returns `title` 属性に載せる 1 行の説明。
 */
function describe(delivery: DeliveryStatus): string {
  const hint = DELIVERY_STATE_HINTS[delivery.state];
  const updated = `最終更新 ${formatDateTime(delivery.updatedAt)}`;
  const published =
    delivery.state === DeliveryState.Undelivered
      ? "最終配信 —"
      : `最終配信 ${formatDateTime(delivery.lastPublishedAt)}`;
  return `${hint}（${updated} / ${published}）`;
}

/**
 * 配信状態（適用済み / 未適用 / 未配信）を表す pill。一覧・エディタ・意見マップで共通に使う。
 *
 * 公開状態（下書き/公開）の {@link import("./StatusPill.tsx").StatusPill} とは別の軸で、
 * 「いま編集元にある内容が公開ページへ反映済みか」を示す。
 * @param props.delivery - 表示する配信状態（{@link DeliveryStatus}）。
 * @returns pill の React 要素。
 */
export function DeliveryPill({ delivery }: { delivery: DeliveryStatus }) {
  return (
    <span className={`pill ${DELIVERY_STATE_PILL[delivery.state]}`} title={describe(delivery)}>
      <span className="dot" />
      {DELIVERY_STATE_LABELS[delivery.state]}
    </span>
  );
}
