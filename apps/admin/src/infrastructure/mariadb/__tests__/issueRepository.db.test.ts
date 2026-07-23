// MariaDbIssueRepository の DB 結合テスト。DB が無い環境ではスキップ（RUN_DB_TESTS=1 で有効化）。
import {
  CausalEdge,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
  Weight,
} from "@clarisse/domain";
import { eq } from "drizzle-orm";
import type { Pool } from "mysql2/promise";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../../config/loadConfig.ts";
import { createMariaDb, type MariaDb, migrateMariaDb } from "../db.ts";
import { MariaDbIssueRepository } from "../issueRepository.ts";
import { IssueMapper } from "../mapper/issue.mapper.ts";
import { IssueRowSetMapper } from "../mapper/issueRowSet.mapper.ts";
import { createPool } from "../pool.ts";
import { categories } from "../schema/index.ts";

const RUN_DB = process.env.RUN_DB_TESTS === "1";
const CATEGORY_ID = "cat-repo-test";
const ISSUE_ID = "issue-repo-test";

function sampleIssue(): Issue {
  const focal = new CausalNode({
    id: "n-focal",
    position: NodePosition.Focal,
    title: { en: "Yen breaks 160", ja: "円160円突破" },
    description: { en: "", ja: "" },
    confidence: new Confidence(90),
    label: EpistemicLabel.Fact,
    parentId: null,
    order: 0,
  });
  const cause = new CausalNode({
    id: "n-cause",
    position: NodePosition.Cause,
    title: { en: "Rate gap", ja: "金利差" },
    description: { en: "", ja: "" },
    confidence: new Confidence(78),
    label: EpistemicLabel.Fact,
    parentId: "n-focal",
    order: 1,
  });
  return new Issue({
    id: ISSUE_ID,
    slug: new Slug("yen-160"),
    categoryId: CATEGORY_ID,
    title: { en: "Yen breaks 160", ja: "円160円突破" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Draft,
    publishedAt: null,
    heroImageUrl: null,
    causalMap: new CausalMap({
      nodes: [focal, cause],
      edges: [
        new CausalEdge({
          id: "e1",
          fromNodeId: "n-cause",
          toNodeId: "n-focal",
          weight: new Weight(0.7),
        }),
      ],
    }),
  });
}

describe.skipIf(!RUN_DB)("MariaDbIssueRepository (db)", () => {
  let pool: Pool;
  let db: MariaDb;
  let repo: MariaDbIssueRepository;

  beforeAll(async () => {
    pool = createPool(loadConfig().mariadb);
    db = createMariaDb(pool);
    await migrateMariaDb(db);
    repo = new MariaDbIssueRepository(db, new IssueMapper(), new IssueRowSetMapper());
  });

  afterAll(async () => {
    await pool?.end();
  });

  beforeEach(async () => {
    await repo.delete(ISSUE_ID);
    await db.delete(categories).where(eq(categories.id, CATEGORY_ID));
    await db.insert(categories).values({
      id: CATEGORY_ID,
      slug: "economy-repo-test",
      name: '{"en":"Economy","ja":"経済"}',
      colorToken: "cat-economy",
      publishStatus: PublishStatus.Published,
    });
  });

  it("正常系: save → findById で因果マップごと同値に復元できる", async () => {
    const original = sampleIssue();
    await repo.save(original);

    const back = await repo.findById(ISSUE_ID);
    expect(back).not.toBeNull();
    expect(back?.slug.value).toBe("yen-160");
    expect(back?.status).toBe(PublishStatus.Draft);
    expect(back?.title).toEqual({ en: "Yen breaks 160", ja: "円160円突破" });
    expect(back?.causalMap.nodes).toHaveLength(2);
    expect(back?.causalMap.edges).toHaveLength(1);
    expect(back?.causalMap.edges[0]?.weight.value).toBe(0.7);
    expect(back?.isValid()).toBe(true);
    const focal = back?.causalMap.nodes.find((n) => n.position === NodePosition.Focal);
    expect(focal?.confidence.value).toBe(90);
  });

  it("正常系: save は冪等（再保存で子が重複せず全置換される）", async () => {
    const issue = sampleIssue();
    await repo.save(issue);
    await repo.save(issue);
    const back = await repo.findById(ISSUE_ID);
    expect(back?.causalMap.nodes).toHaveLength(2);
    expect(back?.causalMap.edges).toHaveLength(1);
  });

  it("正常系: findAll に保存した Issue が含まれ、delete 後は findById が null", async () => {
    await repo.save(sampleIssue());
    const all = await repo.findAll();
    expect(all.some((i) => i.id === ISSUE_ID)).toBe(true);

    await repo.delete(ISSUE_ID);
    expect(await repo.findById(ISSUE_ID)).toBeNull();
  });
});
