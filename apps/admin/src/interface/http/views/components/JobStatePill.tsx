import type { GenerationJobState } from "../../../../application/jobs/generationJobState.ts";
import {
  GENERATION_JOB_STATE_HINTS,
  GENERATION_JOB_STATE_LABELS,
  GENERATION_JOB_STATE_PILL,
} from "../domainLabels.ts";

/**
 * バックグラウンド生成ジョブの状態（待機中 / 実行中 / 完了 / 失敗 / 上限で停止）を表す pill。
 *
 * 配信状態の {@link import("./DeliveryPill.tsx").DeliveryPill} と同じ流儀（`.pill` ＋ `.dot` ＋
 * `title` に補足説明）で揃える。
 * @param props.state - 表示するジョブ状態。
 * @returns pill の React 要素。
 */
export function JobStatePill({ state }: { state: GenerationJobState }) {
  return (
    <span
      className={`pill ${GENERATION_JOB_STATE_PILL[state]}`}
      title={GENERATION_JOB_STATE_HINTS[state]}
    >
      <span className="dot" />
      {GENERATION_JOB_STATE_LABELS[state]}
    </span>
  );
}
