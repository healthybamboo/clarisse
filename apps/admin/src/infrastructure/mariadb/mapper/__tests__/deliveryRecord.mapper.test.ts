import { describe, expect, it } from "vitest";
import {
  DeliveryState,
  resolveDeliveryStatus,
} from "../../../../application/delivery/deliveryStatus.ts";
import { DeliveryRecordMapper } from "../deliveryRecord.mapper.ts";

describe("DeliveryRecordMapper", () => {
  const mapper = new DeliveryRecordMapper();

  it("正常系: MariaDB の DATETIME 文字列を ISO 8601 UTC へ揃える", () => {
    const record = mapper.map({
      id: "i1",
      updatedAt: "2026-07-29 10:00:00",
      lastPublishedAt: "2026-07-29 09:30:00",
    });
    expect(record).toEqual({
      id: "i1",
      updatedAt: "2026-07-29T10:00:00Z",
      lastPublishedAt: "2026-07-29T09:30:00Z",
    });
  });

  it("正常系: 未配信（last_published_at が NULL）はそのまま null で返す", () => {
    const record = mapper.map({
      id: "i1",
      updatedAt: "2026-07-29 10:00:00",
      lastPublishedAt: null,
    });
    expect(record.lastPublishedAt).toBeNull();
  });

  it("正常系: 小数秒が付いていても秒精度へ切り詰めて両者の形式を揃える", () => {
    const record = mapper.map({
      id: "i1",
      updatedAt: "2026-07-29 10:00:00.000",
      lastPublishedAt: "2026-07-29 10:00:00",
    });
    expect(record.updatedAt).toBe("2026-07-29T10:00:00Z");
    expect(record.lastPublishedAt).toBe("2026-07-29T10:00:00Z");
    // 形式が揃うので、同時刻は「適用済み」と判定できる（切り詰めないと辞書順がずれる）。
    expect(resolveDeliveryStatus(record).state).toBe(DeliveryState.UpToDate);
  });

  it("正常系: 写した結果がそのまま配信状態の判定に使える（未適用）", () => {
    const record = mapper.map({
      id: "i1",
      updatedAt: "2026-07-29 10:00:01",
      lastPublishedAt: "2026-07-29 10:00:00",
    });
    expect(resolveDeliveryStatus(record).state).toBe(DeliveryState.Stale);
  });
});
