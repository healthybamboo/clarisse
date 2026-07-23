import "reflect-metadata";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildContainer } from "../container.ts";
import { TOKENS } from "../tokens.ts";

// composition root の回帰: マスタ鍵（CLARISSE_SECRET_KEY）が無い環境でも起動できること。
// SECRET_BOX を `useValue: null` で登録すると tsyringe が注入時に落ちるため、useFactory で登録している。
// この経路（AI キー保管の解決）が例外にならないことを実際の buildContainer で担保する。
describe("buildContainer", () => {
  const original = { ...process.env };

  beforeEach(() => {
    delete process.env.CLARISSE_SECRET_KEY;
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it("正常系: CLARISSE_SECRET_KEY 未設定でも AI キー保管を解決でき、保管不可になる", () => {
    const c = buildContainer();
    const repo = c.resolve(TOKENS.AI_CREDENTIAL_REPOSITORY);
    // マスタ鍵が無いので封緘できない＝画面からのキー登録は不可（起動自体は成功する）。
    expect(repo.canStore()).toBe(false);
  });

  it("正常系: CLARISSE_SECRET_KEY があれば保管可能になる", () => {
    // 32 バイトを base64 で（openssl rand -base64 32 相当）。
    process.env.CLARISSE_SECRET_KEY = Buffer.alloc(32, 7).toString("base64");
    const c = buildContainer();
    expect(c.resolve(TOKENS.AI_CREDENTIAL_REPOSITORY).canStore()).toBe(true);
  });
});
