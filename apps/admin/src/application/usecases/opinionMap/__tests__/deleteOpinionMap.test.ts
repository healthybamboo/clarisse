import { describe, expect, it } from "vitest";
import type { OpinionMapPublisher } from "../../../ports/opinionMapPublisher.ts";
import type { OpinionMapRepository } from "../../../ports/opinionMapRepository.ts";
import { DeleteOpinionMap } from "../deleteOpinionMap.ts";

describe("DeleteOpinionMap", () => {
  it("正常系: D1 から取り下げてから編集元を削除する（D1 → 編集元 の順）", async () => {
    const calls: string[] = [];
    const repository: OpinionMapRepository = {
      findByEvent: async () => [],
      findById: async () => null,
      save: async () => {},
      delete: async (id: string) => {
        calls.push(`repo.delete(${id})`);
      },
      findDeliveryRecord: async () => null,
      markPublished: async () => {},
    };
    const publisher: OpinionMapPublisher = {
      publish: async () => {},
      unpublish: async (id: string) => {
        calls.push(`publisher.unpublish(${id})`);
      },
    };

    await new DeleteOpinionMap(repository, publisher).execute("om-1");

    // reader に残さないよう D1 除去を先に、編集元削除を後に。
    expect(calls).toEqual(["publisher.unpublish(om-1)", "repo.delete(om-1)"]);
  });
});
