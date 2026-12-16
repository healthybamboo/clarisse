import { afterEach, describe, expect, it, vi } from "vitest";
import { createAnthropicClient } from "../anthropicClient.ts";

describe("createAnthropicClient", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("正常系: 渡した API キーで認証し、env の認証トークンは使わない", () => {
    vi.stubEnv("ANTHROPIC_AUTH_TOKEN", "env-token");
    const client = createAnthropicClient("sk-ant-api03-abc123");
    expect(client.apiKey).toBe("sk-ant-api03-abc123");
    expect(client.authToken).toBeNull();
  });
});
