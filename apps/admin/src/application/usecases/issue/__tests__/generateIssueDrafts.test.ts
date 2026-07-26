import { describe, expect, it } from "vitest";
import type { GenerateIssueDraft } from "../generateIssueDraft.ts";
import { GenerateIssueDrafts } from "../generateIssueDrafts.ts";
import type { IssueGenerationCommand } from "../issueGenerationCommand.ts";

function cmd(topic: string): IssueGenerationCommand {
  return {
    id: `id-${topic}`,
    categoryId: "c1",
    topic,
    context: null,
    causeCount: 3,
    futureCount: 3,
  };
}

/** `GenerateIssueDraft` を差し替える最小の fake（呼ばれた topic を記録し、結果 or 例外を返す）。 */
function fakeSingle(handler: (command: IssueGenerationCommand) => { id: string }): {
  usecase: GenerateIssueDraft;
  calls: string[];
} {
  const calls: string[] = [];
  const usecase = {
    execute: async (command: IssueGenerationCommand) => {
      calls.push(command.topic);
      return handler(command);
    },
  } as unknown as GenerateIssueDraft;
  return { usecase, calls };
}

describe("GenerateIssueDrafts", () => {
  it("正常系: 選んだ主題を直列に処理し、全件成功を created に集める", async () => {
    const { usecase, calls } = fakeSingle((command) => ({ id: `issue-${command.topic}` }));
    const result = await new GenerateIssueDrafts(usecase).execute([cmd("a"), cmd("b")]);

    expect(calls).toEqual(["a", "b"]); // 直列・投入順
    expect(result.created.map((r) => r.issueId)).toEqual(["issue-a", "issue-b"]);
    expect(result.failed).toHaveLength(0);
  });

  it("正常系: 途中で失敗しても止めず、成功分は残し失敗は理由を集める", async () => {
    const { usecase } = fakeSingle((command) => {
      if (command.topic === "boom") throw new Error("生成失敗");
      return { id: `issue-${command.topic}` };
    });
    const result = await new GenerateIssueDrafts(usecase).execute([
      cmd("a"),
      cmd("boom"),
      cmd("b"),
    ]);

    expect(result.created.map((r) => r.topic)).toEqual(["a", "b"]);
    expect(result.failed).toEqual([{ topic: "boom", issueId: null, error: "生成失敗" }]);
  });

  it("正常系: 空配列なら何もせず空の結果を返す", async () => {
    const { usecase, calls } = fakeSingle((command) => ({ id: command.id }));
    const result = await new GenerateIssueDrafts(usecase).execute([]);

    expect(calls).toEqual([]);
    expect(result).toEqual({ created: [], failed: [] });
  });
});
