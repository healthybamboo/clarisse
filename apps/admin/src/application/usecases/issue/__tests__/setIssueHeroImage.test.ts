import "reflect-metadata";
import {
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { IdGenerator } from "../../../ports/idGenerator.ts";
import type { ImageStore, ImageUpload } from "../../../ports/imageStore.ts";
import { HeroImageValidationError } from "../heroImageValidationError.ts";
import { IssueCommandMapper } from "../mapper/issueCommand.mapper.ts";
import { IssueInputMapper } from "../mapper/issueInput.mapper.ts";
import { SetIssueHeroImage } from "../setIssueHeroImage.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

/** put されたキー/URL を記録するだけの fake（実際の R2 は叩かない）。 */
class FakeImageStore implements ImageStore {
  readonly puts: ImageUpload[] = [];
  canStore(): boolean {
    return true;
  }
  async put(upload: ImageUpload): Promise<string> {
    this.puts.push(upload);
    return `https://img.example/${upload.key}`;
  }
}

/** 決定的な ID を返す fake。 */
class FixedIdGenerator implements IdGenerator {
  next(): string {
    return "fixed-id";
  }
}

/** 焦点ノード 1 つの妥当な Issue を作る（画像は未設定）。 */
function issue(heroImageUrl: string | null = null): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Draft,
    publishedAt: null,
    heroImageUrl,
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

describe("SetIssueHeroImage", () => {
  let repo: InMemoryIssueRepository;
  let store: FakeImageStore;

  function build(): SetIssueHeroImage {
    const c = container.createChildContainer();
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repo });
    c.register(TOKENS.IMAGE_STORE, { useValue: store });
    c.register(TOKENS.ID_GENERATOR, { useValue: new FixedIdGenerator() });
    c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });
    c.register(TOKENS.ISSUE_COMMAND_MAPPER, { useClass: IssueCommandMapper });
    return c.resolve(SetIssueHeroImage);
  }

  beforeEach(() => {
    repo = new InMemoryIssueRepository();
    store = new FakeImageStore();
    repo.store.set("i1", issue());
  });

  it("正常系: 画像を put して Issue に公開 URL を持たせ、拡張子はキーに反映する", async () => {
    const updated = await build().upload("i1", {
      bytes: new Uint8Array([1, 2, 3]),
      contentType: "image/png",
    });
    expect(store.puts).toHaveLength(1);
    expect(store.puts[0].key).toBe("hero/i1/fixed-id.png");
    expect(updated.heroImageUrl).toBe("https://img.example/hero/i1/fixed-id.png");
    // 永続化された Issue にも反映される。
    expect((await repo.findById("i1"))?.heroImageUrl).toBe(
      "https://img.example/hero/i1/fixed-id.png",
    );
  });

  it("正常系: 画像を外すと URL が null になる（保管はしない）", async () => {
    repo.store.set("i1", issue("https://img.example/hero/i1/old.jpg"));
    const updated = await build().remove("i1");
    expect(updated.heroImageUrl).toBeNull();
    expect(store.puts).toHaveLength(0);
  });

  it("異常系: 非対応の形式は保管せず却下する", async () => {
    await expect(
      build().upload("i1", { bytes: new Uint8Array([1]), contentType: "application/pdf" }),
    ).rejects.toBeInstanceOf(HeroImageValidationError);
    expect(store.puts).toHaveLength(0);
  });

  it("異常系: 5 MiB を超える画像は保管せず却下する", async () => {
    const tooBig = new Uint8Array(5 * 1024 * 1024 + 1);
    await expect(
      build().upload("i1", { bytes: tooBig, contentType: "image/jpeg" }),
    ).rejects.toBeInstanceOf(HeroImageValidationError);
    expect(store.puts).toHaveLength(0);
  });

  it("異常系: 存在しない Issue はエラー", async () => {
    await expect(
      build().upload("missing", { bytes: new Uint8Array([1]), contentType: "image/jpeg" }),
    ).rejects.toThrow(/not found/);
  });
});
