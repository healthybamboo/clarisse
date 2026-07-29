import { describe, expect, it } from "vitest";
import type { AttachedOpinionMap, GenerateIssueDraft } from "../generateIssueDraft.ts";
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

/** 意見マップまで作れた状態（既定）。 */
const OPINION_OK: AttachedOpinionMap = {
  generated: true,
  stanceCount: 3,
  rateLimited: false,
  error: null,
};

/**
 * `GenerateIssueDraft` を差し替える最小の fake（呼ばれた topic を記録し、結果 or 例外を返す）。
 * @param handler - 1 件ぶんの結果を返す（例外を投げれば失敗を再現できる）。
 * @returns fake のユースケースと、呼ばれた topic の記録。
 */
function fakeSingle(
  handler: (command: IssueGenerationCommand) => {
    id: string;
    opinion?: AttachedOpinionMap;
  },
): {
  usecase: GenerateIssueDraft;
  calls: string[];
  notifyFlags: (boolean | undefined)[];
} {
  const calls: string[] = [];
  const notifyFlags: (boolean | undefined)[] = [];
  const usecase = {
    execute: async (command: IssueGenerationCommand, options?: { notify?: boolean }) => {
      calls.push(command.topic);
      notifyFlags.push(options?.notify);
      const { id, opinion } = handler(command);
      return { issue: { id }, opinion: opinion ?? OPINION_OK };
    },
  } as unknown as GenerateIssueDraft;
  return { usecase, calls, notifyFlags };
}

describe("GenerateIssueDrafts", () => {
  it("正常系: 選んだ主題を直列に処理し、全件成功を created に集める", async () => {
    const { usecase, calls } = fakeSingle((command) => ({ id: `issue-${command.topic}` }));
    const result = await new GenerateIssueDrafts(usecase).execute([cmd("a"), cmd("b")]);

    expect(calls).toEqual(["a", "b"]); // 直列・投入順
    expect(result.created.map((r) => r.issueId)).toEqual(["issue-a", "issue-b"]);
    expect(result.failed).toHaveLength(0);
    expect(result.rateLimited).toBe(false);
    expect(result.skipped).toBe(0);
  });

  it("正常系: 1 件終えるごとに進捗を通知する", async () => {
    const { usecase } = fakeSingle((command) => ({ id: `issue-${command.topic}` }));
    const progress: [number, number][] = [];
    await new GenerateIssueDrafts(usecase).execute(
      [cmd("a"), cmd("b"), cmd("c")],
      (done, total) => {
        progress.push([done, total]);
      },
    );

    expect(progress).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it("正常系: レート上限（429）に当たったらそこで打ち切り、残りを未処理として数える", async () => {
    const { usecase, calls } = fakeSingle((command) => {
      if (command.topic !== "a") {
        const error = new Error("Rate limit reached");
        error.name = "RateLimitError";
        Object.assign(error, { status: 429 });
        throw error;
      }
      return { id: `issue-${command.topic}` };
    });
    const result = await new GenerateIssueDrafts(usecase).execute([cmd("a"), cmd("b"), cmd("c")]);

    expect(calls).toEqual(["a", "b"]); // c は投げない
    expect(result.created.map((r) => r.topic)).toEqual(["a"]);
    expect(result.failed).toHaveLength(0); // 上限は「失敗」に混ぜない
    expect(result.rateLimited).toBe(true);
    expect(result.skipped).toBe(2);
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
    expect(result.failed).toEqual([
      { index: 1, topic: "boom", issueId: null, error: "生成失敗", opinion: null },
    ]);
  });

  it("正常系: 空配列なら何もせず空の結果を返す", async () => {
    const { usecase, calls } = fakeSingle((command) => ({ id: command.id }));
    const result = await new GenerateIssueDrafts(usecase).execute([]);

    expect(calls).toEqual([]);
    expect(result).toEqual({
      created: [],
      failed: [],
      rateLimited: false,
      cancelled: false,
      skipped: 0,
    });
  });

  it("正常系: 1 本ごとの通知は抑止して呼ぶ（決着時に 1 通へまとめるため）", async () => {
    const { usecase, notifyFlags } = fakeSingle((command) => ({ id: `issue-${command.topic}` }));

    await new GenerateIssueDrafts(usecase).execute([cmd("a"), cmd("b")]);

    expect(notifyFlags).toEqual([false, false]);
  });

  it("正常系: 各件の意見マップの結果を created に持ち帰る", async () => {
    const { usecase } = fakeSingle((command) => ({
      id: `issue-${command.topic}`,
      opinion: { generated: true, stanceCount: 5, rateLimited: false, error: null },
    }));

    const result = await new GenerateIssueDrafts(usecase).execute([cmd("a")]);

    expect(result.created[0].opinion?.stanceCount).toBe(5);
  });

  it("正常系: 意見マップでレート上限に当たったら、その記事は残したうえで打ち切る", async () => {
    // issue は保存済みなので成功として残す。残りに着手しても同じく弾かれるだけなので進めない。
    const { usecase, calls } = fakeSingle((command) => ({
      id: `issue-${command.topic}`,
      opinion:
        command.topic === "a"
          ? { generated: false, stanceCount: 0, rateLimited: true, error: "429" }
          : { generated: true, stanceCount: 3, rateLimited: false, error: null },
    }));

    const result = await new GenerateIssueDrafts(usecase).execute([cmd("a"), cmd("b"), cmd("c")]);

    expect(calls).toEqual(["a"]); // b・c には着手しない
    expect(result.created.map((r) => r.topic)).toEqual(["a"]);
    expect(result.rateLimited).toBe(true);
    expect(result.skipped).toBe(2);
  });

  it("正常系: 中止を告げられたらその 1 件は残して打ち切る", async () => {
    // その記事は作り終えているので成果として残す（捨てると、直前の生成が無駄になる）。
    let stop = false;
    const { usecase, calls } = fakeSingle((command) => {
      stop = command.topic === "a";
      return { id: `issue-${command.topic}` };
    });

    const result = await new GenerateIssueDrafts(usecase).execute(
      [cmd("a"), cmd("b"), cmd("c")],
      undefined,
      () => stop,
    );

    expect(calls).toEqual(["a"]);
    expect(result.created.map((r) => r.topic)).toEqual(["a"]);
    expect(result.cancelled).toBe(true);
    expect(result.skipped).toBe(2);
  });

  it("正常系: 中止を告げられなければ最後まで走る", async () => {
    const { usecase, calls } = fakeSingle((command) => ({ id: `issue-${command.topic}` }));

    const result = await new GenerateIssueDrafts(usecase).execute(
      [cmd("a"), cmd("b")],
      undefined,
      () => false,
    );

    expect(calls).toEqual(["a", "b"]);
    expect(result.cancelled).toBe(false);
  });
});
