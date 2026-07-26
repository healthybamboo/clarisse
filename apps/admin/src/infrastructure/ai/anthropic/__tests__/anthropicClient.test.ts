import { describe, expect, it } from "vitest";
import { createAnthropicClient, isSubscriptionToken } from "../anthropicClient.ts";

describe("isSubscriptionToken", () => {
  it("正常系: sk-ant-oat… はサブスクの OAuth トークンと判定する", () => {
    expect(isSubscriptionToken("sk-ant-oat01-abc123")).toBe(true);
  });

  it("正常系: sk-ant-api… は API キーと判定する（false）", () => {
    expect(isSubscriptionToken("sk-ant-api03-abc123")).toBe(false);
  });
});

describe("createAnthropicClient", () => {
  it("正常系: API キーは x-api-key 認証（apiKey が入り authToken は空）", () => {
    const client = createAnthropicClient("sk-ant-api03-abc123");
    expect(client.apiKey).toBe("sk-ant-api03-abc123");
    expect(client.authToken).toBeNull();
  });

  it("正常系: サブスクトークンは Bearer 認証（authToken が入り apiKey は空）", () => {
    const client = createAnthropicClient("sk-ant-oat01-abc123");
    expect(client.authToken).toBe("sk-ant-oat01-abc123");
    expect(client.apiKey).toBeNull();
  });
});
