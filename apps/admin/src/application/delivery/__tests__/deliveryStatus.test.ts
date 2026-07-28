import { describe, expect, it } from "vitest";
import { DeliveryState, resolveDeliveryStatus } from "../deliveryStatus.ts";

describe("resolveDeliveryStatus", () => {
  it("正常系: 最終適用日時が無ければ未配信と判定する", () => {
    const status = resolveDeliveryStatus({
      id: "i1",
      updatedAt: "2026-07-29T10:00:00Z",
      lastPublishedAt: null,
    });
    expect(status.state).toBe(DeliveryState.Undelivered);
    expect(status.lastPublishedAt).toBeNull();
  });

  it("正常系: 最終更新日時と最終適用日時が同時刻なら適用済みと判定する", () => {
    const status = resolveDeliveryStatus({
      id: "i1",
      updatedAt: "2026-07-29T10:00:00Z",
      lastPublishedAt: "2026-07-29T10:00:00Z",
    });
    expect(status.state).toBe(DeliveryState.UpToDate);
  });

  it("正常系: 配信のあとに編集されていれば未適用（要再配信）と判定する", () => {
    const status = resolveDeliveryStatus({
      id: "i1",
      updatedAt: "2026-07-29T10:00:01Z",
      lastPublishedAt: "2026-07-29T10:00:00Z",
    });
    expect(status.state).toBe(DeliveryState.Stale);
  });

  it("正常系: 配信のほうが新しければ適用済みと判定する", () => {
    const status = resolveDeliveryStatus({
      id: "i1",
      updatedAt: "2026-07-29T09:59:59Z",
      lastPublishedAt: "2026-07-29T10:00:00Z",
    });
    expect(status.state).toBe(DeliveryState.UpToDate);
  });

  it("正常系: 取り下げ後（最終適用日時をクリア）は未配信に戻る", () => {
    const published = resolveDeliveryStatus({
      id: "i1",
      updatedAt: "2026-07-29T10:00:00Z",
      lastPublishedAt: "2026-07-29T10:00:00Z",
    });
    const unpublished = resolveDeliveryStatus({
      id: "i1",
      updatedAt: "2026-07-29T11:00:00Z",
      lastPublishedAt: null,
    });
    expect(published.state).toBe(DeliveryState.UpToDate);
    expect(unpublished.state).toBe(DeliveryState.Undelivered);
  });

  it("正常系: 年をまたいでも辞書順比較が時刻の前後と一致する", () => {
    const status = resolveDeliveryStatus({
      id: "i1",
      updatedAt: "2027-01-01T00:00:00Z",
      lastPublishedAt: "2026-12-31T23:59:59Z",
    });
    expect(status.state).toBe(DeliveryState.Stale);
  });

  it("正常系: 判定に使った時刻をそのまま返す（画面表示に使う）", () => {
    const status = resolveDeliveryStatus({
      id: "i1",
      updatedAt: "2026-07-29T10:00:01Z",
      lastPublishedAt: "2026-07-29T10:00:00Z",
    });
    expect(status.updatedAt).toBe("2026-07-29T10:00:01Z");
    expect(status.lastPublishedAt).toBe("2026-07-29T10:00:00Z");
  });
});
