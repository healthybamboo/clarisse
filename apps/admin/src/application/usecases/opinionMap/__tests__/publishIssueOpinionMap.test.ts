import "reflect-metadata";
import type { Issue } from "@clarisse/domain";
import { OpinionAxis, OpinionMap, PublishStatus } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { DeliveryRecord } from "../../../delivery/deliveryRecord.ts";
import type { IssueRepository } from "../../../ports/issueRepository.ts";
import type { OpinionMapRepository } from "../../../ports/opinionMapRepository.ts";
import { PublishIssueOpinionMap } from "../publishIssueOpinionMap.ts";
import { PublishOpinionMap } from "../publishOpinionMap.ts";

/** 立場を持たない意見マップ 1 件（このユースケースは中身を見ない）。 */
function map(id: string, eventId: string): OpinionMap {
  return new OpinionMap({
    id,
    eventId,
    axis: new OpinionAxis({
      leftPole: { en: "Correct", ja: "是正" },
      rightPole: { en: "Accept", ja: "容認" },
    }),
    stances: [],
    status: PublishStatus.Draft,
  });
}

/**
 * 焦点事象の有無だけを変えられる issue の fake。
 * @param focalEventId - 焦点事象の ID。持たないなら `null`。
 */
function issue(focalEventId: string | null): Issue {
  return { id: "issue-1", focalEventId } as unknown as Issue;
}

/** publish された意見マップ ID を記録する子コンテナを組む。 */
function build(stored: Issue | null, maps: OpinionMap[]) {
  const publishedIds: string[] = [];
  const issues: IssueRepository = {
    findById: async () => stored,
  } as unknown as IssueRepository;
  const opinionMaps: OpinionMapRepository = {
    findByEvent: async (eventId: string) => maps.filter((m) => m.eventId === eventId),
    findById: async () => null,
    save: async () => {},
    delete: async () => {},
    findDeliveryRecord: async (): Promise<DeliveryRecord | null> => null,
    markPublished: async () => {},
  };

  const c = container.createChildContainer();
  c.register(TOKENS.ISSUE_REPOSITORY, { useValue: issues });
  c.register(TOKENS.OPINION_MAP_REPOSITORY, { useValue: opinionMaps });
  c.register(PublishOpinionMap, {
    useValue: {
      execute: async (id: string) => {
        publishedIds.push(id);
        return map(id, "ev1");
      },
    } as unknown as PublishOpinionMap,
  });
  return { usecase: c.resolve(PublishIssueOpinionMap), publishedIds };
}

describe("PublishIssueOpinionMap", () => {
  beforeEach(() => {
    container.reset();
  });

  it("正常系: 焦点事象に紐づく意見マップをすべて publish する", async () => {
    const { usecase, publishedIds } = build(issue("ev1"), [map("om1", "ev1"), map("om2", "ev1")]);

    expect(await usecase.execute("issue-1")).toBe(2);
    expect(publishedIds).toEqual(["om1", "om2"]);
  });

  it("正常系: 別の事象に紐づく意見マップは publish しない", async () => {
    const { usecase, publishedIds } = build(issue("ev1"), [map("om9", "ev-other")]);

    expect(await usecase.execute("issue-1")).toBe(0);
    expect(publishedIds).toEqual([]);
  });

  it("正常系: 焦点事象を持たない issue は 0 件で正常終了する", async () => {
    // 意見マップは必須ではない。無いことを失敗にすると自動公開が止まる。
    const { usecase, publishedIds } = build(issue(null), [map("om1", "ev1")]);

    expect(await usecase.execute("issue-1")).toBe(0);
    expect(publishedIds).toEqual([]);
  });

  it("異常系: issue が見つからなければ拒否する", async () => {
    const { usecase } = build(null, []);

    await expect(usecase.execute("issue-1")).rejects.toThrow(/イシューが見つかりません/);
  });
});
