// MariaDbEventGraphRepository の DB 結合テスト。DB が無い環境ではスキップ（RUN_DB_TESTS=1 で有効化）。
import {
  CausalLink,
  Confidence,
  EpistemicLabel,
  Event,
  EventDirection,
  PublishStatus,
  Slug,
  Source,
  Weight,
} from "@clarisse/domain";
import { inArray } from "drizzle-orm";
import type { Pool } from "mysql2/promise";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../../config/loadConfig.ts";
import { createMariaDb, type MariaDb, migrateMariaDb } from "../db.ts";
import { MariaDbEventGraphRepository } from "../eventGraphRepository.ts";
import { CausalLinkMapper } from "../mapper/causalLink.mapper.ts";
import { CausalLinkRowMapper } from "../mapper/causalLinkRow.mapper.ts";
import { EventMapper } from "../mapper/event.mapper.ts";
import { EventRowMapper } from "../mapper/eventRow.mapper.ts";
import { createPool } from "../pool.ts";
import { causalLinks, events } from "../schema/index.ts";

const RUN_DB = process.env.RUN_DB_TESTS === "1";
const IDS = ["ev-test-focal", "ev-test-cause", "ev-test-deep", "ev-test-future"];
const LINK_IDS = ["ln-test-1", "ln-test-2", "ln-test-3"];

function event(id: string, slug: string, title: string): Event {
  return new Event({
    id,
    slug: new Slug(slug),
    title: { en: title, ja: title },
    description: { en: "", ja: "" },
    confidence: new Confidence(70),
    label: EpistemicLabel.Fact,
    status: PublishStatus.Draft,
    occurredAt: null,
  });
}

function link(id: string, from: string, to: string, weight: number, order = 0): CausalLink {
  return new CausalLink({
    id,
    fromEventId: from,
    toEventId: to,
    weight: new Weight(weight),
    order,
  });
}

describe.skipIf(!RUN_DB)("MariaDbEventGraphRepository (db)", () => {
  let pool: Pool;
  let db: MariaDb;
  let repo: MariaDbEventGraphRepository;

  beforeAll(async () => {
    pool = createPool(loadConfig().mariadb);
    db = createMariaDb(pool);
    await migrateMariaDb(db);
    repo = new MariaDbEventGraphRepository(
      db,
      new EventMapper(),
      new EventRowMapper(),
      new CausalLinkMapper(),
      new CausalLinkRowMapper(),
    );
  });

  afterAll(async () => {
    await pool?.end();
  });

  beforeEach(async () => {
    await db.delete(causalLinks).where(inArray(causalLinks.id, LINK_IDS));
    await db.delete(events).where(inArray(events.id, IDS));
    // deep → cause → focal → future（原因 → 結果の向き）
    await repo.saveEvent(event("ev-test-focal", "ev-test-focal", "Focal"));
    await repo.saveEvent(event("ev-test-cause", "ev-test-cause", "Cause"));
    await repo.saveEvent(event("ev-test-deep", "ev-test-deep", "Deep cause"));
    await repo.saveEvent(event("ev-test-future", "ev-test-future", "Future"));
    await repo.saveLink(link("ln-test-1", "ev-test-cause", "ev-test-focal", 0.8));
    await repo.saveLink(link("ln-test-2", "ev-test-deep", "ev-test-cause", 0.6));
    await repo.saveLink(link("ln-test-3", "ev-test-focal", "ev-test-future", 0.5));
  });

  it("正常系: saveEvent → findEvent で同値に復元できる", async () => {
    const withSource = new Event({
      ...event("ev-test-focal", "ev-test-focal", "Focal"),
      sources: [
        new Source({
          outlet: "Reuters",
          title: "Yen slides",
          url: "https://www.reuters.com/markets/yen",
          note: { en: "note", ja: "メモ" },
        }),
      ],
    });
    await repo.saveEvent(withSource);

    const back = await repo.findEvent("ev-test-focal");
    expect(back?.slug.value).toBe("ev-test-focal");
    expect(back?.status).toBe(PublishStatus.Draft);
    expect(back?.sources).toHaveLength(1);
    expect(back?.sources[0].url).toBe("https://www.reuters.com/markets/yen");
  });

  it("正常系: slug で引ける", async () => {
    expect((await repo.findEventBySlug("ev-test-cause"))?.id).toBe("ev-test-cause");
  });

  it("正常系: searchEvents は slug の部分一致で拾う", async () => {
    const hits = await repo.searchEvents("ev-test-deep", 10);
    expect(hits.map((e) => e.id)).toContain("ev-test-deep");
    expect(hits.every((e) => e.id !== "ev-test-focal")).toBe(true);
  });

  it("正常系: searchEvents は見出しの部分一致でも拾う", async () => {
    const hits = await repo.searchEvents("Deep", 10);
    expect(hits.map((e) => e.id)).toContain("ev-test-deep");
  });

  it("正常系: searchEvents は空文字なら直近の事象を返す", async () => {
    const hits = await repo.searchEvents("   ", 50);
    expect(hits.map((e) => e.id)).toEqual(expect.arrayContaining([...IDS]));
  });

  it("正常系: 焦点から深さ 2 の近傍を切り出す（原因側・未来側の両方向）", async () => {
    const graph = await repo.findGraphAround("ev-test-focal", 2);
    expect(graph.events.map((e) => e.id).sort()).toEqual([...IDS].sort());
    expect(graph.isValid()).toBe(true);

    const causes = graph.branches("ev-test-focal", EventDirection.Cause, 2);
    expect(causes.map((b) => b.event.id)).toEqual(["ev-test-cause"]);
    expect(causes[0].children.map((b) => b.event.id)).toEqual(["ev-test-deep"]);
    const futures = graph.branches("ev-test-focal", EventDirection.Future, 2);
    expect(futures.map((b) => b.event.id)).toEqual(["ev-test-future"]);
  });

  it("正常系: 深さ 1 なら 1 段だけ（端で切れたリンクは落とす＝dangling を作らない）", async () => {
    const graph = await repo.findGraphAround("ev-test-focal", 1);
    expect(graph.events.map((e) => e.id).sort()).toEqual(
      ["ev-test-cause", "ev-test-focal", "ev-test-future"].sort(),
    );
    expect(graph.validate()).toEqual([]);
    expect(graph.branches("ev-test-focal", EventDirection.Cause, 2)[0].children).toEqual([]);
  });

  it("正常系: 中心をすげ替えると原因と未来が入れ替わる", async () => {
    const graph = await repo.findGraphAround("ev-test-cause", 1);
    expect(
      graph.branches("ev-test-cause", EventDirection.Future, 1).map((b) => b.event.id),
    ).toEqual(["ev-test-focal"]);
    expect(graph.branches("ev-test-cause", EventDirection.Cause, 1).map((b) => b.event.id)).toEqual(
      ["ev-test-deep"],
    );
  });

  it("正常系: deleteEvent は繋がるリンクごと消す", async () => {
    await repo.deleteEvent("ev-test-future");
    expect(await repo.findEvent("ev-test-future")).toBeNull();
    const graph = await repo.findGraphAround("ev-test-focal", 2);
    expect(graph.links.map((l) => l.id).sort()).toEqual(["ln-test-1", "ln-test-2"]);
  });

  it("正常系: deleteLink はリンクだけ消す", async () => {
    await repo.deleteLink("ln-test-3");
    expect(await repo.findEvent("ev-test-future")).not.toBeNull();
    const graph = await repo.findGraphAround("ev-test-focal", 2);
    expect(graph.links.map((l) => l.id)).not.toContain("ln-test-3");
  });

  it("異常系: 存在しない焦点なら空のグラフ", async () => {
    const graph = await repo.findGraphAround("ev-missing", 2);
    expect(graph.events).toEqual([]);
    expect(graph.links).toEqual([]);
  });
});
