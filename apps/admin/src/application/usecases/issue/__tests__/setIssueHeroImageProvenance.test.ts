import "reflect-metadata";
import {
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  ImageProvenance,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { IssueCommandMapper } from "../mapper/issueCommand.mapper.ts";
import { IssueInputMapper } from "../mapper/issueInput.mapper.ts";
import { SetIssueHeroImageProvenance } from "../setIssueHeroImageProvenance.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

/** 焦点ノード 1 つの妥当な Issue（画像・出所は引数で変えられる）。 */
function issue(
  heroImageUrl: string | null = "https://img.example/hero/i1/a.png",
  heroImageProvenance: ImageProvenance | null = null,
): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Draft,
    publishedAt: null,
    heroImageUrl,
    heroImageProvenance,
    causalMap: new CausalMap({
      nodes: [
        new CausalNode({
          id: "focal",
          position: NodePosition.Focal,
          title: { en: "f", ja: "焦点" },
          description: { en: "", ja: "" },
          confidence: new Confidence(90),
          label: EpistemicLabel.Fact,
          parentId: null,
          order: 0,
        }),
      ],
      edges: [],
    }),
  });
}

describe("SetIssueHeroImageProvenance", () => {
  let repo: InMemoryIssueRepository;

  function build(): SetIssueHeroImageProvenance {
    const c = container.createChildContainer();
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repo });
    c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });
    c.register(TOKENS.ISSUE_COMMAND_MAPPER, { useClass: IssueCommandMapper });
    return c.resolve(SetIssueHeroImageProvenance);
  }

  beforeEach(() => {
    container.reset();
    repo = new InMemoryIssueRepository();
    repo.store.set("i1", issue());
  });

  it("正常系: 手で AI 生成を設定できる", async () => {
    // 別のツールで作った AI 画像を入稿することもある。自動で付いたものだけが AI 生成として
    // 扱われると、読者への表示義務を満たせない画像が残る。
    const updated = await build().execute("i1", ImageProvenance.AiGenerated);

    expect(updated.heroImageProvenance).toBe(ImageProvenance.AiGenerated);
    expect((await repo.findById("i1"))?.heroImageProvenance).toBe(ImageProvenance.AiGenerated);
  });

  it("正常系: 出所の記録を外せる", async () => {
    repo.store.set("i1", issue("https://img.example/a.png", ImageProvenance.AiGenerated));

    const updated = await build().execute("i1", null);

    expect(updated.heroImageProvenance).toBeNull();
  });

  it("正常系: 画像そのものは触らない", async () => {
    const updated = await build().execute("i1", ImageProvenance.StockFree);

    expect(updated.heroImageUrl).toBe("https://img.example/hero/i1/a.png");
  });

  it("異常系: 画像が無いのに出所だけ付けようとしたら拒否する", async () => {
    // 出所だけ残ると、次に入稿した別の画像へその記録が引き継がれてしまう。
    repo.store.set("i1", issue(null));

    await expect(build().execute("i1", ImageProvenance.AiGenerated)).rejects.toThrow(
      /画像が設定されていないため/,
    );
  });

  it("正常系: 画像が無くても記録を外す操作は通る", async () => {
    repo.store.set("i1", issue(null));

    expect((await build().execute("i1", null)).heroImageProvenance).toBeNull();
  });

  it("異常系: Issue が見つからなければ拒否する", async () => {
    await expect(build().execute("missing", null)).rejects.toThrow(/イシューが見つかりません/);
  });
});
