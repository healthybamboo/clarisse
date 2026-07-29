import { describe, expect, it } from "vitest";
import { distributeArticleQuota } from "../articleQuota.ts";

describe("distributeArticleQuota", () => {
  it("正常系: 割り切れるときは均等に分ける", () => {
    expect(distributeArticleQuota(24, 4)).toEqual([6, 6, 6, 6]);
  });

  it("正常系: 割り切れないぶんは先頭から 1 本ずつ足す（合計は目標本数）", () => {
    const quota = distributeArticleQuota(25, 11);

    expect(quota).toEqual([3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2]);
    expect(quota.reduce((sum, count) => sum + count, 0)).toBe(25);
  });

  it("正常系: カテゴリ数の方が多ければ後ろのカテゴリは 0 本になる", () => {
    expect(distributeArticleQuota(2, 5)).toEqual([1, 1, 0, 0, 0]);
  });

  it("異常系: カテゴリが 0 件なら空配列を返す", () => {
    expect(distributeArticleQuota(10, 0)).toEqual([]);
  });

  it("異常系: 目標本数が 0 以下なら全カテゴリ 0 本になる", () => {
    expect(distributeArticleQuota(-5, 3)).toEqual([0, 0, 0]);
  });
});
