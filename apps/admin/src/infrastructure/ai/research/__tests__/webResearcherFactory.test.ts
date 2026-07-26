import { describe, expect, it } from "vitest";
import { AgentSdkWebResearcher } from "../agentSdkWebResearcher.ts";
import { MessagesApiWebResearcher } from "../messagesApiWebResearcher.ts";
import { createWebResearcher } from "../webResearcherFactory.ts";

describe("createWebResearcher", () => {
  it("正常系: 従量課金 API キー（sk-ant-api…）は Messages API 経路を選ぶ", () => {
    expect(createWebResearcher("sk-ant-api03-xxxx")).toBeInstanceOf(MessagesApiWebResearcher);
  });

  it("正常系: サブスクの OAuth トークン（sk-ant-api 以外）は Agent SDK 経路を選ぶ", () => {
    expect(createWebResearcher("sk-ant-oat01-yyyy")).toBeInstanceOf(AgentSdkWebResearcher);
  });
});
