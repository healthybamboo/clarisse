import { migrate } from "drizzle-orm/mysql2/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MariaDb } from "../db.ts";
import { migrateMariaDb } from "../db.ts";

vi.mock("drizzle-orm/mysql2/migrator", () => ({ migrate: vi.fn() }));

const migrateMock = vi.mocked(migrate);
const db = {} as MariaDb;

describe("migrateMariaDb", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    migrateMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("正常系: 1 回で成功すれば即座に完了する", async () => {
    migrateMock.mockResolvedValueOnce(undefined);
    await migrateMariaDb(db);
    expect(migrateMock).toHaveBeenCalledTimes(1);
  });

  it("正常系: MariaDB 未 Ready で失敗しても、接続できるまでリトライして成功する", async () => {
    migrateMock
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValueOnce(undefined);
    const promise = migrateMariaDb(db);
    // 2 回ぶんのリトライ待ち（2s × 2）を進める。
    await vi.advanceTimersByTimeAsync(4000);
    await expect(promise).resolves.toBeUndefined();
    expect(migrateMock).toHaveBeenCalledTimes(3);
  });

  it("異常系: リトライ上限まで失敗し続けたら最後のエラーを送出する", async () => {
    migrateMock.mockRejectedValue(new Error("boom"));
    const promise = migrateMariaDb(db);
    const assertion = expect(promise).rejects.toThrow("boom");
    // 上限（30 回）ぶんのリトライ待ちを進める。
    await vi.advanceTimersByTimeAsync(2000 * 30);
    await assertion;
    expect(migrateMock).toHaveBeenCalledTimes(30);
  });
});
