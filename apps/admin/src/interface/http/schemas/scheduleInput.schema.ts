// HTTP ルート入力（admin のスケジュール設定フォーム）の境界検証。**cron 式は受け取らない**——
// 受け取るのは「選ぶだけ」の値だけで、そこから次回実行時刻を導くのは application 層の仕事。
import { z } from "zod";
import {
  SCHEDULE_INTERVAL_HOURS,
  SCHEDULE_MINUTES,
  ScheduleFrequency,
} from "../../../application/schedule/scheduleFrequency.ts";
import { isSupportedScheduleTimeZone } from "../../../application/schedule/scheduleTimeZone.ts";
import type { GenerationScheduleCommand } from "../../../application/usecases/schedule/generationScheduleCommand.ts";

/** 1 回の実行で作れる本数の上限（AI 呼び出しが直列なので、1 回の実行時間の上限でもある）。 */
const MAX_ARTICLES_PER_RUN = 100;

/**
 * 1 回の実行で作る本数の選択肢。フォームの `<select>` を描くために使う。
 *
 * 1 日 100 本を目安にするなら「6 時間ごと × 25 本」「12 時間ごと × 50 本」あたりを選ぶ。
 */
export const ARTICLES_PER_RUN_OPTIONS: readonly number[] = [5, 10, 15, 20, 25, 30, 50, 100];

/**
 * スケジュール設定の HTTP 入力スキーマ。`parse` すると
 * {@link GenerationScheduleCommand} に適合した値を返す。
 *
 * チェックボックス（`enabled`）は**外すとキーごと届かない**ので、存在＝有効として扱う。
 * タイムゾーンは選択肢に無い値を弾く（未知の IANA 名で次回時刻の計算が壊れないようにする）。
 */
export const ScheduleInputSchema = z
  .object({
    enabled: z.union([z.literal("on"), z.literal("true")]).optional(),
    frequency: z.nativeEnum(ScheduleFrequency),
    runHour: z.coerce.number().int().min(0).max(23),
    runMinute: z.coerce
      .number()
      .int()
      .refine((value) => SCHEDULE_MINUTES.includes(value), "分は 0/15/30/45 から選んでください"),
    intervalHours: z.coerce
      .number()
      .int()
      .refine(
        (value) => SCHEDULE_INTERVAL_HOURS.includes(value),
        "間隔は選択肢の時間数から選んでください",
      ),
    timeZone: z
      .string()
      .refine(isSupportedScheduleTimeZone, "タイムゾーンは選択肢から選んでください"),
    articlesPerRun: z.coerce.number().int().min(1).max(MAX_ARTICLES_PER_RUN),
  })
  .transform(
    (v): GenerationScheduleCommand => ({
      enabled: v.enabled !== undefined,
      frequency: v.frequency,
      runHour: v.runHour,
      runMinute: v.runMinute,
      intervalHours: v.intervalHours,
      timeZone: v.timeZone,
      articlesPerRun: v.articlesPerRun,
    }),
  );
