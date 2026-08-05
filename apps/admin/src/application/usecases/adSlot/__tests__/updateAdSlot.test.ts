import "reflect-metadata";
import { type AdSlot, AdSlotKey, AdSlotMode } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { AdSlotValidationError } from "../adSlotValidationError.ts";
import { UpdateAdSlot } from "../updateAdSlot.ts";

/** 保存された枠を覚えるだけの fake。 */
class FakeRepository {
  readonly saved: AdSlot[] = [];
  async findAll(): Promise<AdSlot[]> {
    return this.saved;
  }
  async findByKey(): Promise<AdSlot | null> {
    return null;
  }
  async save(slot: AdSlot): Promise<void> {
    this.saved.push(slot);
  }
}

/** 配信された枠を覚えるだけの fake。 */
class FakePublisher {
  readonly published: AdSlot[] = [];
  async publish(slot: AdSlot): Promise<void> {
    this.published.push(slot);
  }
}

function build() {
  const repository = new FakeRepository();
  const publisher = new FakePublisher();
  const c = container.createChildContainer();
  c.register(TOKENS.AD_SLOT_REPOSITORY, { useValue: repository });
  c.register(TOKENS.AD_SLOT_PUBLISHER, { useValue: publisher });
  return { usecase: c.resolve(UpdateAdSlot), repository, publisher };
}

/** 直販の入力。 */
function command(over: Record<string, string> = {}) {
  return {
    key: AdSlotKey.TopBelowStories,
    mode: AdSlotMode.Direct,
    imageUrl: "https://img.example.com/b.png",
    linkUrl: "https://ad.example.com/lp",
    advertiser: "Example Corp",
    alt: "バナー",
    note: "8 月分",
    ...over,
  } as Parameters<UpdateAdSlot["execute"]>[0];
}

describe("UpdateAdSlot", () => {
  beforeEach(() => {
    container.reset();
  });

  it("正常系: 保存と同時に配信する（保存したのに出ていない状態を作らない）", async () => {
    const { usecase, repository, publisher } = build();

    await usecase.execute(command());

    expect(repository.saved).toHaveLength(1);
    expect(publisher.published).toHaveLength(1);
    expect(publisher.published[0]?.servesDirect()).toBe(true);
  });

  it("正常系: AdSense へ戻しても入力した素材は保持する（打ち直させない）", async () => {
    const { usecase, repository } = build();

    await usecase.execute(command({ mode: AdSlotMode.AdSense }));

    // 編集元には残す。配信側で落とすのは D1 のマッパーの仕事。
    expect(repository.saved[0]?.creative?.advertiser).toBe("Example Corp");
    expect(repository.saved[0]?.servesDirect()).toBe(false);
  });

  it("異常系: 直販なのに素材が欠けていれば保存も配信もしない", async () => {
    const { usecase, repository, publisher } = build();

    await expect(usecase.execute(command({ linkUrl: "" }))).rejects.toThrow(AdSlotValidationError);
    expect(repository.saved).toEqual([]);
    expect(publisher.published).toEqual([]);
  });

  it("異常系: http/https 以外のリンク先を拒む", async () => {
    const { usecase } = build();

    await expect(usecase.execute(command({ linkUrl: "javascript:alert(1)" }))).rejects.toThrow(
      AdSlotValidationError,
    );
  });

  it("正常系: 素材が空なら creative は null（AdSense のまま触っていない枠）", async () => {
    const { usecase, repository } = build();

    await usecase.execute(
      command({ mode: AdSlotMode.AdSense, imageUrl: "", linkUrl: "", advertiser: "", alt: "" }),
    );

    expect(repository.saved[0]?.creative).toBeNull();
  });
});
