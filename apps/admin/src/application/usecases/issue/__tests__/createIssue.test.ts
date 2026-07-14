import "reflect-metadata";
import {
  EpistemicLabel,
  InvalidSlugError,
  type Issue,
  NodePosition,
  PublishStatus,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { CreateIssue } from "../createIssue.ts";
import { IssueValidationError } from "../issueValidationError.ts";
import { IssueInputMapper } from "../mapper/issueInput.mapper.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

function validInput() {
  return {
    id: "i1",
    slug: "yen-160",
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Draft,
    publishedAt: null,
    causalMap: {
      nodes: [
        {
          id: "n-focal",
          position: NodePosition.Focal,
          title: { en: "Focal", ja: "焦点" },
          description: { en: "", ja: "" },
          confidence: 90,
          label: EpistemicLabel.Fact,
          parentId: null,
          order: 0,
        },
      ],
      edges: [],
    },
  };
}

describe("CreateIssue", () => {
  let repo: InMemoryIssueRepository;
  let usecase: CreateIssue;

  beforeEach(() => {
    repo = new InMemoryIssueRepository();
    const c = container.createChildContainer();
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repo });
    c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });
    usecase = c.resolve(CreateIssue);
  });

  it("正常系: 検証済み入力を保存して Issue を返す", async () => {
    const issue: Issue = await usecase.execute(validInput());
    expect(issue.id).toBe("i1");
    expect(repo.store.has("i1")).toBe(true);
    expect((await repo.findById("i1"))?.slug.value).toBe("yen-160");
  });

  it("異常系: 入力の形が不正なら ZodError で弾く（保存しない）", async () => {
    const bad = { ...validInput(), title: { en: "only-en" } };
    await expect(usecase.execute(bad)).rejects.toThrowError();
    expect(repo.store.size).toBe(0);
  });

  it("異常系: 焦点ノードが無いと IssueValidationError（focal-count 違反を保持）", async () => {
    const input = validInput();
    input.causalMap.nodes = input.causalMap.nodes.map((n) => ({
      ...n,
      position: NodePosition.Cause,
    }));
    await expect(usecase.execute(input)).rejects.toBeInstanceOf(IssueValidationError);
    try {
      await usecase.execute(input);
    } catch (e) {
      expect((e as IssueValidationError).violations.map((v) => v.code)).toContain("focal-count");
    }
    expect(repo.store.size).toBe(0);
  });

  it("異常系: 不正な slug は InvalidSlugError（VO 境界検証・保存しない）", async () => {
    await expect(usecase.execute({ ...validInput(), slug: "Bad Slug" })).rejects.toBeInstanceOf(
      InvalidSlugError,
    );
    expect(repo.store.size).toBe(0);
  });

  it("異常系: 同じ ID が既に存在すると拒否する", async () => {
    await usecase.execute(validInput());
    await expect(usecase.execute(validInput())).rejects.toThrow(/already exists/);
    expect(repo.store.size).toBe(1);
  });
});
