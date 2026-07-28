import "reflect-metadata";
import {
  Confidence,
  EpistemicLabel,
  Event,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { InMemoryIssueRepository } from "../../issue/__tests__/inMemoryIssueRepository.ts";
import { ExtractIssueFromEvent } from "../extractIssueFromEvent.ts";
import { GetIssuesFocusedOnEvent } from "../getIssuesFocusedOnEvent.ts";
import { InMemoryEventGraphRepository } from "./inMemoryEventGraphRepository.ts";

/** 抜き出し元になる、公開済み・独自 slug の共有事象。 */
function focalEvent(): Event {
  return new Event({
    id: "ev-1",
    slug: new Slug("taiwan-strait"),
    title: { en: "Taiwan strait tension", ja: "台湾海峡の緊張" },
    description: { en: "lead in english", ja: "日本語のリード" },
    confidence: new Confidence(88),
    label: EpistemicLabel.Fact,
    status: PublishStatus.Published,
    occurredAt: "2026-05-01T00:00:00Z",
  });
}

describe("ExtractIssueFromEvent", () => {
  let issues: InMemoryIssueRepository;
  let graphs: InMemoryEventGraphRepository;
  let extract: ExtractIssueFromEvent;
  let focused: GetIssuesFocusedOnEvent;

  beforeEach(() => {
    issues = new InMemoryIssueRepository();
    graphs = new InMemoryEventGraphRepository();
    graphs.events.set("ev-1", focalEvent());
    const c = container.createChildContainer();
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: issues });
    c.register(TOKENS.EVENT_GRAPH_REPOSITORY, { useValue: graphs });
    extract = c.resolve(ExtractIssueFromEvent);
    focused = c.resolve(GetIssuesFocusedOnEvent);
  });

  it("正常系: 事象を焦点にした下書きイシューを作る", async () => {
    const issue = await extract.execute({ issueId: "i1", eventId: "ev-1", categoryId: "c1" });

    expect(issue.status).toBe(PublishStatus.Draft);
    expect(issue.publishedAt).toBeNull();
    expect(issue.categoryId).toBe("c1");
    expect(issue.title).toEqual({ en: "Taiwan strait tension", ja: "台湾海峡の緊張" });
    expect(issue.lead).toEqual({ en: "lead in english", ja: "日本語のリード" });
    expect(await issues.findById("i1")).not.toBeNull();
  });

  it("正常系: 焦点は元の事象のままなので、元の地図と繋がったままになる", async () => {
    const issue = await extract.execute({ issueId: "i1", eventId: "ev-1", categoryId: "c1" });

    expect(issue.focalEventId).toBe("ev-1");
    const focalNode = issue.causalMap.nodes.find((node) => node.position === NodePosition.Focal);
    expect(focalNode?.id).toBe("ev-1");
    expect(await focused.execute("ev-1")).toHaveLength(1);
  });

  it("正常系: 抜き出しても共有事象の slug・公開状態を書き換えない", async () => {
    await extract.execute({ issueId: "i1", eventId: "ev-1", categoryId: "c1" });

    const event = await graphs.findEvent("ev-1");
    expect(event?.slug.value).toBe("taiwan-strait");
    expect(event?.status).toBe(PublishStatus.Published);
    expect(event?.occurredAt).toBe("2026-05-01T00:00:00Z");
  });

  it("正常系: 見出しから slug を作り、衝突したら連番で避ける", async () => {
    const first = await extract.execute({ issueId: "i1", eventId: "ev-1", categoryId: "c1" });
    const second = await extract.execute({ issueId: "i2", eventId: "ev-1", categoryId: "c1" });

    expect(first.slug.value).toBe("taiwan-strait-tension");
    expect(second.slug.value).toBe("taiwan-strait-tension-2");
  });

  it("異常系: 存在しない事象は拒否する", async () => {
    await expect(
      extract.execute({ issueId: "i1", eventId: "missing", categoryId: "c1" }),
    ).rejects.toThrow(/事象が見つかりません/);
  });

  it("異常系: カテゴリが空なら不変条件違反として拒否する", async () => {
    await expect(
      extract.execute({ issueId: "i1", eventId: "ev-1", categoryId: "" }),
    ).rejects.toThrow(/invalid issue/);
  });
});
