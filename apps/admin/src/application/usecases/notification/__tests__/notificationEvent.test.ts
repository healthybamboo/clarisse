import { describe, expect, it } from "vitest";
import { NotificationEvent, packEvents, parseEvents } from "../notificationEvent.ts";

describe("packEvents / parseEvents", () => {
  it("正常系: 購読イベントを 1 カラムへ畳んで元に戻せる（往復）", () => {
    const events = [NotificationEvent.AiGenerationCompleted];
    expect(parseEvents(packEvents(events))).toEqual(events);
  });

  it("正常系: 空の購読は空文字へ畳み、空文字は空配列へ戻す（往復）", () => {
    expect(packEvents([])).toBe("");
    expect(parseEvents("")).toEqual([]);
  });

  it("正常系: 重複を落とし、列挙の宣言順に正規化する", () => {
    const packed = packEvents([
      NotificationEvent.AiGenerationCompleted,
      NotificationEvent.AiGenerationCompleted,
    ]);
    expect(packed).toBe(NotificationEvent.AiGenerationCompleted);
  });

  it("正常系: 前後の空白が入っていても読み戻せる", () => {
    expect(parseEvents(` ${NotificationEvent.AiGenerationCompleted} `)).toEqual([
      NotificationEvent.AiGenerationCompleted,
    ]);
  });

  it("異常系: 未知のイベント値は落とす（廃止イベント・手書きの行）", () => {
    expect(parseEvents("PUBLISH_FAILED")).toEqual([]);
    expect(parseEvents(`PUBLISH_FAILED,${NotificationEvent.AiGenerationCompleted}`)).toEqual([
      NotificationEvent.AiGenerationCompleted,
    ]);
  });
});
