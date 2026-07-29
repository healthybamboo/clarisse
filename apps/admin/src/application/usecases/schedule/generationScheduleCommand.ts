import type { ScheduleFrequency } from "../../schedule/scheduleFrequency.ts";

/**
 * スケジュール設定を保存するときの検証済みコマンド（画面の選択そのもの）。
 *
 * **実行実績（前回・次回）は含まない**。次回実行時刻はこの選択から導出するものであって、
 * 編集者が直接入力する値ではない（{@link import("./updateGenerationSchedule.ts").UpdateGenerationSchedule}
 * が計算して保存する）。
 * @property enabled - 定期生成を動かすなら `true`。
 * @property frequency - 間隔の決め方（{@link ScheduleFrequency}）。
 * @property runHour - 実行時刻の「時」（0–23・現地時間）。
 * @property runMinute - 実行時刻の「分」（0/15/30/45・現地時間）。
 * @property intervalHours - 「N 時間ごと」の N（24 の約数）。
 * @property timeZone - 時刻を解釈するタイムゾーン（IANA 名）。
 * @property articlesPerRun - 1 回の実行で作ることを目指す本数。
 */
export interface GenerationScheduleCommand {
  enabled: boolean;
  frequency: ScheduleFrequency;
  runHour: number;
  runMinute: number;
  intervalHours: number;
  timeZone: string;
  articlesPerRun: number;
}
