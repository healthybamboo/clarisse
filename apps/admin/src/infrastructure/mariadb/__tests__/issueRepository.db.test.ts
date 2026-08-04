// MariaDbIssueRepository の DB 結合テスト。DB が無い環境ではスキップ（RUN_DB_TESTS=1 で有効化）。
import {
  CausalEdge,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  ImageProvenance,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
  Weight,
} from "@clarisse/domain";
import { eq, inArray } from "drizzle-orm";
import type { Pool } from "mysql2/promise";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../../config/loadConfig.ts";
import { createMariaDb, type MariaDb, migrateMariaDb } from "../db.ts";
import { MariaDbEventGraphRepository } from "../eventGraphRepository.ts";
import { MariaDbIssueRepository } from "../issueRepository.ts";
import { CausalLinkMapper } from "../mapper/causalLink.mapper.ts";
import { CausalLinkRowMapper } from "../mapper/causalLinkRow.mapper.ts";
import { DeliveryRecordMapper } from "../mapper/deliveryRecord.mapper.ts";
import { EventMapper } from "../mapper/event.mapper.ts";
import { EventRowMapper } from "../mapper/eventRow.mapper.ts";
import { IssueGraphMapper } from "../mapper/issueGraph.mapper.ts";
import { IssueRowMapper } from "../mapper/issueRow.mapper.ts";
import { createPool } from "../pool.ts";
import { categories, causalLinks, events, issues } from "../schema/index.ts";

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
    slug: new Slug("yen-160-repo-test"),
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
    const graphs = new MariaDbEventGraphRepository(
      db,
      new EventMapper(),
      new EventRowMapper(),
      new CausalLinkMapper(),
      new CausalLinkRowMapper(),
    );
    repo = new MariaDbIssueRepository(
      db,
      graphs,
      new IssueGraphMapper(),
      new IssueRowMapper(),
      new EventRowMapper(),
      new CausalLinkRowMapper(),
      new DeliveryRecordMapper(),
    );
  });

  afterAll(async () => {
    await pool?.end();
  });

  beforeEach(async () => {
    await repo.delete(ISSUE_ID);
    // 前回の実行が中断して残した事象・リンクを掃除する（リンク → 事象の順）。
    await db.delete(causalLinks).where(inArray(causalLinks.id, ["ln-n-focal", "ln-n-cause"]));
    await db.delete(events).where(inArray(events.id, ["n-focal", "n-cause"]));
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
    expect(back?.slug.value).toBe("yen-160-repo-test");
    expect(back?.status).toBe(PublishStatus.Draft);
    expect(back?.title).toEqual({ en: "Yen breaks 160", ja: "円160円突破" });
    expect(back?.causalMap.nodes).toHaveLength(2);
    expect(back?.causalMap.edges).toHaveLength(1);
    expect(back?.causalMap.edges[0]?.weight.value).toBe(0.7);
    expect(back?.isValid()).toBe(true);
    const focal = back?.causalMap.nodes.find((n) => n.position === NodePosition.Focal);
    expect(focal?.confidence.value).toBe(90);
  });

  it("正常系: 2 回目の保存でも画像・出所・クレジットが書き換わる", async () => {
    // 更新の列を手で並べていたころ、画像のクレジットと出所が書き漏れていて「保存したのに
    // 変わらない」が静かに起きていた。挿入だけでなく**更新でも**全項目が届くことを見る。
    const base = sampleIssue();
    await repo.save(base);

    const updated = new Issue({
      id: base.id,
      slug: base.slug,
      categoryId: base.categoryId,
      focalEventId: base.focalEventId,
      title: base.title,
      lead: base.lead,
      status: base.status,
      publishedAt: base.publishedAt,
      heroImageUrl: "https://img.example/hero/updated.png",
      heroImageProvenance: ImageProvenance.AiGenerated,
      causalMap: base.causalMap,
    });
    await repo.save(updated);

    const back = await repo.findById(ISSUE_ID);
    expect(back?.heroImageUrl).toBe("https://img.example/hero/updated.png");
    expect(back?.heroImageProvenance).toBe(ImageProvenance.AiGenerated);
  });

  it("正常系: 2 回目の保存で出所を外せる", async () => {
    const base = sampleIssue();
    const withProvenance = new Issue({
      id: base.id,
      slug: base.slug,
      categoryId: base.categoryId,
      focalEventId: base.focalEventId,
      title: base.title,
      lead: base.lead,
      status: base.status,
      publishedAt: base.publishedAt,
      heroImageUrl: "https://img.example/hero/a.png",
      heroImageProvenance: ImageProvenance.AiGenerated,
      causalMap: base.causalMap,
    });
    await repo.save(withProvenance);

    const cleared = new Issue({
      id: base.id,
      slug: base.slug,
      categoryId: base.categoryId,
      focalEventId: base.focalEventId,
      title: base.title,
      lead: base.lead,
      status: base.status,
      publishedAt: base.publishedAt,
      heroImageUrl: "https://img.example/hero/a.png",
      heroImageProvenance: null,
      causalMap: base.causalMap,
    });
    await repo.save(cleared);

    expect((await repo.findById(ISSUE_ID))?.heroImageProvenance).toBeNull();
  });

  it("正常系: 保存だけでは未配信、markPublished で適用済み、以後の保存で未適用になる", async () => {
    const issue = sampleIssue();
    await repo.save(issue);
    // 1. まだ配信していない → 最終適用日時は無い。
    expect((await repo.findDeliveryRecord(ISSUE_ID))?.lastPublishedAt).toBeNull();

    // 2. 配信を記録すると、最終更新日時と最終適用日時が同じ時刻に揃う（＝適用済み）。
    //    以降の編集が必ず「あと」になるよう、記録する時刻は過去に置く。
    await repo.markPublished(ISSUE_ID, "2020-01-01T00:00:00.000Z");
    const published = await repo.findDeliveryRecord(ISSUE_ID);
    expect(published?.lastPublishedAt).toBe("2020-01-01T00:00:00Z");
    expect(published?.updatedAt).toBe(published?.lastPublishedAt);

    // 3. そのあと保存すると最終更新日時だけが進む（＝未適用）。体裁が同じでも因果マップだけ
    //    変わることがあるので、集約の保存は必ず最終更新日時を進める（同じ内容で確認する）。
    await repo.save(issue);
    const edited = await repo.findDeliveryRecord(ISSUE_ID);
    expect(edited).not.toBeNull();
    expect(edited?.lastPublishedAt).toBe("2020-01-01T00:00:00Z");
    expect((edited?.updatedAt ?? "") > (edited?.lastPublishedAt ?? "")).toBe(true);

    // 4. 取り下げると最終適用日時が消えて未配信へ戻る。
    await repo.clearPublishedMark(ISSUE_ID);
    expect((await repo.findDeliveryRecord(ISSUE_ID))?.lastPublishedAt).toBeNull();
  });

  it("正常系: save は冪等（再保存で事象・リンクが重複しない）", async () => {
    const issue = sampleIssue();
    await repo.save(issue);
    await repo.save(issue);
    const back = await repo.findById(ISSUE_ID);
    expect(back?.causalMap.nodes).toHaveLength(2);
    expect(back?.causalMap.edges).toHaveLength(1);
  });

  it("正常系: UUID の ID を持つノードを保存できる（ln-<uuid> が id 桁溢れしない）", async () => {
    // エディタ/AI 生成はノード ID に UUID(36 文字)を使う。リンク ID は `ln-<childId>`=39 文字に
    // なるので、causal_links.id が 36 のままだと「Data too long for column 'id'」で保存に失敗する。
    const uuid = "11111111-2222-3333-4444-555555555555"; // 36 文字（UUID 形）
    const focal = new CausalNode({
      id: "n-focal",
      position: NodePosition.Focal,
      title: { en: "Focal", ja: "焦点" },
      description: { en: "", ja: "" },
      confidence: new Confidence(90),
      label: EpistemicLabel.Fact,
      parentId: null,
      order: 0,
    });
    const cause = new CausalNode({
      id: uuid,
      position: NodePosition.Cause,
      title: { en: "UUID cause", ja: "UUID 原因" },
      description: { en: "", ja: "" },
      confidence: new Confidence(70),
      label: EpistemicLabel.Fact,
      parentId: "n-focal",
      order: 1,
    });
    const issue = new Issue({
      ...sampleIssue(),
      causalMap: new CausalMap({
        nodes: [focal, cause],
        edges: [
          new CausalEdge({
            id: "e1",
            fromNodeId: uuid,
            toNodeId: "n-focal",
            weight: new Weight(0.6),
          }),
        ],
      }),
    });

    await repo.save(issue);

    const back = await repo.findById(ISSUE_ID);
    expect(back?.causalMap.nodes.some((n) => n.id === uuid)).toBe(true);

    await db.delete(causalLinks).where(inArray(causalLinks.id, [`ln-${uuid}`]));
    await db.delete(events).where(inArray(events.id, [uuid]));
  });

  it("正常系: findAll に保存した Issue が含まれ、delete 後は findById が null", async () => {
    await repo.save(sampleIssue());
    const all = await repo.findAll();
    expect(all.some((i) => i.id === ISSUE_ID)).toBe(true);

    await repo.delete(ISSUE_ID);
    expect(await repo.findById(ISSUE_ID)).toBeNull();
  });

  it("正常系: 共有事象を別イシューが再保存で消さない（approach B の安全化）", async () => {
    // イシューを保存すると n-focal / n-cause が事象になる。
    await repo.save(sampleIssue());
    // その原因事象 n-cause を「別イシュー B の焦点」として共有する。
    const OTHER = "issue-repo-test-b";
    await db.delete(causalLinks).where(inArray(causalLinks.id, ["ln-n-cause-b"]));
    await db.delete(issues).where(eq(issues.id, OTHER));
    await db.insert(issues).values({
      id: OTHER,
      slug: "shared-focus-b",
      categoryId: CATEGORY_ID,
      focalEventId: "n-cause",
      title: '{"en":"B","ja":"B"}',
      lead: "{}",
      publishStatus: PublishStatus.Draft,
      publishedAt: null,
      heroImageUrl: null,
    });

    // A を編集して再保存（焦点の見出しを変える）。共有事象 n-cause を消してはならない。
    const edited = new Issue({ ...sampleIssue(), title: { en: "A2", ja: "A2" } });
    await repo.save(edited);

    // 共有事象 n-cause と、B の焦点参照が生き残っている。
    const back = await repo.findById(OTHER);
    expect(back).not.toBeNull();
    expect(back?.focalEventId).toBe("n-cause");
    const [ev] = await db.select().from(events).where(eq(events.id, "n-cause"));
    expect(ev).toBeDefined();

    await db.delete(issues).where(eq(issues.id, OTHER));
  });
});
