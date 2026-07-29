import "reflect-metadata";
import { CausalMap, Issue, OpinionAxis, OpinionMap, PublishStatus, Slug } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { IssuePublisher } from "../../../ports/issuePublisher.ts";
import type { OpinionMapPublisher } from "../../../ports/opinionMapPublisher.ts";
import type { OpinionMapRepository } from "../../../ports/opinionMapRepository.ts";
import { DeleteOpinionMap } from "../../opinionMap/deleteOpinionMap.ts";
import { DeleteIssue } from "../deleteIssue.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

/** 呼ばれた順番を 1 本の記録に残す（削除の順序が要件なので、順序ごと検証する）。 */
class CallLog {
  readonly calls: string[] = [];
}

function issue(id: string, focalEventId: string | null, status = PublishStatus.Draft): Issue {
  return new Issue({
    id,
    slug: new Slug(`slug-${id}`),
    categoryId: "c1",
    title: { en: "t", ja: "見出し" },
    lead: { en: "l", ja: "リード" },
    status,
    publishedAt: null,
    heroImageUrl: null,
    causalMap: new CausalMap({ nodes: [], edges: [] }),
    focalEventId,
  });
}

function opinionMap(id: string, eventId: string): OpinionMap {
  return new OpinionMap({
    id,
    eventId,
    axis: new OpinionAxis({ leftPole: { en: "l", ja: "左" }, rightPole: { en: "r", ja: "右" } }),
    stances: [],
    status: PublishStatus.Published,
  });
}

describe("DeleteIssue", () => {
  let issues: InMemoryIssueRepository;
  let log: CallLog;
  let maps: OpinionMap[];

  function build(): DeleteIssue {
    const c = container.createChildContainer();
    const opinionRepo: OpinionMapRepository = {
      findByEvent: async (eventId: string) => maps.filter((map) => map.eventId === eventId),
      findById: async (id: string) => maps.find((map) => map.id === id) ?? null,
      findAll: async () => maps,
      save: async () => {},
      delete: async (id: string) => {
        log.calls.push(`opinion:delete:${id}`);
        maps = maps.filter((map) => map.id !== id);
      },
      markPublished: async () => {},
    } as unknown as OpinionMapRepository;
    const opinionPublisher: OpinionMapPublisher = {
      publish: async () => {},
      unpublish: async (id: string) => {
        log.calls.push(`opinion:unpublish:${id}`);
      },
    } as unknown as OpinionMapPublisher;
    const issuePublisher: IssuePublisher = {
      publish: async () => {},
      unpublish: async (id: string) => {
        log.calls.push(`issue:unpublish:${id}`);
      },
    } as unknown as IssuePublisher;

    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: issues });
    c.register(TOKENS.ISSUE_PUBLISHER, { useValue: issuePublisher });
    c.register(TOKENS.OPINION_MAP_REPOSITORY, { useValue: opinionRepo });
    c.register(TOKENS.OPINION_MAP_PUBLISHER, { useValue: opinionPublisher });
    c.register(DeleteOpinionMap, { useClass: DeleteOpinionMap });
    return c.resolve(DeleteIssue);
  }

  beforeEach(() => {
    issues = new InMemoryIssueRepository();
    log = new CallLog();
    maps = [];
  });

  it("異常系: 見つからない記事を削除しようとしたら落とす", async () => {
    await expect(build().execute("missing")).rejects.toThrow("イシューが見つかりません");
  });

  it("正常系: 配信先から取り下げてから編集元を消す", async () => {
    // 逆順にすると、reader に記事が残ったまま取り下げる手掛かりを失う。
    await issues.save(issue("i1", null));

    await build().execute("i1");

    expect(log.calls).toEqual(["issue:unpublish:i1"]);
    expect(await issues.findById("i1")).toBeNull();
  });

  it("正常系: 未公開の記事でも取り下げを呼ぶ（reader に残すより空振りする方が安全）", async () => {
    await issues.save(issue("i1", null, PublishStatus.Draft));

    await build().execute("i1");

    expect(log.calls).toContain("issue:unpublish:i1");
  });

  it("正常系: 紐づく意見マップも取り下げてから一緒に消す", async () => {
    await issues.save(issue("i1", "ev-1"));
    maps = [opinionMap("m1", "ev-1")];

    await build().execute("i1");

    expect(log.calls).toEqual(["opinion:unpublish:m1", "opinion:delete:m1", "issue:unpublish:i1"]);
    expect(maps).toEqual([]);
  });

  it("正常系: 他の事象の意見マップは消さない", async () => {
    await issues.save(issue("i1", "ev-1"));
    maps = [opinionMap("m1", "ev-1"), opinionMap("m2", "ev-2")];

    await build().execute("i1");

    expect(maps.map((map) => map.id)).toEqual(["m2"]);
  });

  it("正常系: 焦点事象が無い記事でも消せる", async () => {
    await issues.save(issue("i1", null));
    maps = [opinionMap("m1", "ev-1")];

    await build().execute("i1");

    expect(maps.map((map) => map.id)).toEqual(["m1"]); // 意見マップには触れない
    expect(await issues.findById("i1")).toBeNull();
  });
});
