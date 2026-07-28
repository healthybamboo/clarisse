import type { Issue, Outlet } from "@clarisse/domain";
import { OpinionAxis, OpinionMap, PublishStatus } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { DeliveryRecord } from "../../../delivery/deliveryRecord.ts";
import type { Clock } from "../../../ports/clock.ts";
import type { IssueRepository } from "../../../ports/issueRepository.ts";
import type { OpinionMapPublisher } from "../../../ports/opinionMapPublisher.ts";
import type { OpinionMapRepository } from "../../../ports/opinionMapRepository.ts";
import type { OutletRepository } from "../../../ports/outletRepository.ts";
import { PublishOpinionMap } from "../publishOpinionMap.ts";

/** publish が最終適用日時に書く固定時刻。 */
const PUBLISHED_AT = "2026-07-29T10:00:00.000Z";

function map(): OpinionMap {
  return new OpinionMap({
    id: "om1",
    eventId: "ev1",
    axis: new OpinionAxis({
      leftPole: { en: "Correct", ja: "是正" },
      rightPole: { en: "Accept", ja: "容認" },
    }),
    stances: [],
    status: PublishStatus.Draft,
  });
}

/** 呼び出し順を記録する in-memory の依存一式。 */
function build(initial: OpinionMap | null) {
  const calls: string[] = [];
  const repository: OpinionMapRepository = {
    findByEvent: async () => [],
    findById: async () => initial,
    save: async () => {
      calls.push("repo.save");
    },
    delete: async () => {},
    findDeliveryRecord: async (): Promise<DeliveryRecord | null> => null,
    markPublished: async (id: string, at: string) => {
      calls.push(`repo.markPublished(${id}, ${at})`);
    },
  };
  const outlets: OutletRepository = {
    findAll: async (): Promise<Outlet[]> => [],
    findById: async () => null,
    save: async () => {},
    delete: async () => {},
  };
  const issues: Pick<IssueRepository, "findAll"> = { findAll: async (): Promise<Issue[]> => [] };
  const publisher: OpinionMapPublisher = {
    publish: async () => {
      calls.push("publisher.publish");
    },
    unpublish: async () => {},
  };
  const clock: Clock = { nowIso: () => PUBLISHED_AT };
  const usecase = new PublishOpinionMap(
    repository,
    outlets,
    issues as IssueRepository,
    publisher,
    clock,
  );
  return { usecase, calls };
}

describe("PublishOpinionMap", () => {
  it("正常系: D1 反映 → 編集元の保存 → 最終適用日時の記録 の順で実行する", async () => {
    const { usecase, calls } = build(map());
    await usecase.execute("om1");
    // 保存で updated_at が動くので、記録は必ず保存のあと（でないと直後に「未適用」に見える）。
    expect(calls).toEqual([
      "publisher.publish",
      "repo.save",
      `repo.markPublished(om1, ${PUBLISHED_AT})`,
    ]);
  });

  it("正常系: publish 後の意見マップは公開状態になる", async () => {
    const { usecase } = build(map());
    const published = await usecase.execute("om1");
    expect(published.status).toBe(PublishStatus.Published);
  });

  it("異常系: 意見マップが存在しなければ何も配信せず拒否する", async () => {
    const { usecase, calls } = build(null);
    await expect(usecase.execute("om1")).rejects.toThrow(/意見マップが見つかりません/);
    expect(calls).toEqual([]);
  });
});
