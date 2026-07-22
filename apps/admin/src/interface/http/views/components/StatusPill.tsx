import type { PublishStatus } from "@clarisse/domain";
import { PUBLISH_STATUS_LABELS, PUBLISH_STATUS_PILL } from "../domainLabels.ts";

/**
 * 公開状態を表す pill。一覧・エディタで共通に使う。
 * @param props.status - 表示する公開状態（{@link PublishStatus}）。
 * @returns pill の React 要素。
 */
export function StatusPill({ status }: { status: PublishStatus }) {
  return (
    <span className={`pill ${PUBLISH_STATUS_PILL[status]}`}>
      <span className="dot" />
      {PUBLISH_STATUS_LABELS[status]}
    </span>
  );
}
