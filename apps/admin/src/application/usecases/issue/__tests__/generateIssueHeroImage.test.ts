import "reflect-metadata";
import {
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  ImageProvenance,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { IdGenerator } from "../../../ports/idGenerator.ts";
import type {
  GeneratedImage,
  ImageGenerationRequest,
  ImageGenerator,
} from "../../../ports/imageGenerator.ts";
import type { ImageGeneratorRegistry } from "../../../ports/imageGeneratorRegistry.ts";
import type { ImageStore, ImageUpload } from "../../../ports/imageStore.ts";
import { GenerateIssueHeroImage } from "../generateIssueHeroImage.ts";
import { IssueCommandMapper } from "../mapper/issueCommand.mapper.ts";
import { IssueInputMapper } from "../mapper/issueInput.mapper.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

/** 渡された指示文を記録し、決まった画像を返す fake。 */
class FakeImageGenerator implements ImageGenerator {
  readonly requests: ImageGenerationRequest[] = [];
  constructor(
    private readonly available = true,
    private readonly failure: Error | null = null,
  ) {}
  canGenerate(): boolean {
    return this.available;
  }
  async generate(request: ImageGenerationRequest): Promise<GeneratedImage> {
    this.requests.push(request);
    if (this.failure) throw this.failure;
    return { bytes: new Uint8Array([1, 2, 3]), contentType: "image/png" };
  }
}

/** 鍵の有無を模す registry fake（鍵が無い環境＝`null` を返す）。 */
class FakeImageGeneratorRegistry implements ImageGeneratorRegistry {
  /** find() が呼ばれた回数（起動時 1 回でなく毎回引き直すことの確認に使う）。 */
  calls = 0;
  constructor(private readonly generator: ImageGenerator | null) {}
  async find(): Promise<ImageGenerator | null> {
    this.calls += 1;
    return this.generator;
  }
}

/** put を記録するだけの fake（実際の R2 は叩かない）。 */
class FakeImageStore implements ImageStore {
  readonly puts: ImageUpload[] = [];
  constructor(private readonly available = true) {}
  canStore(): boolean {
    return this.available;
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

/** 焦点ノード 1 つの妥当な Issue（画像・出所は引数で変えられる）。 */
function issue(
  heroImageUrl: string | null = null,
  heroImageProvenance: ImageProvenance | null = null,
): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円、1ドル160円突破" },
    lead: { en: "lead", ja: "日米金利差でドル高円安が進んだ。" },
    status: PublishStatus.Draft,
    publishedAt: null,
    heroImageUrl,
    heroImageProvenance,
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

describe("GenerateIssueHeroImage", () => {
  let repo: InMemoryIssueRepository;

  function build(
    generator: ImageGenerator | null,
    store: ImageStore,
    registry = new FakeImageGeneratorRegistry(generator),
  ): GenerateIssueHeroImage {
    const c = container.createChildContainer();
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repo });
    c.register(TOKENS.IMAGE_GENERATOR_REGISTRY, { useValue: registry });
    c.register(TOKENS.IMAGE_STORE, { useValue: store });
    c.register(TOKENS.ID_GENERATOR, { useValue: new FixedIdGenerator() });
    c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });
    c.register(TOKENS.ISSUE_COMMAND_MAPPER, { useClass: IssueCommandMapper });
    return c.resolve(GenerateIssueHeroImage);
  }

  beforeEach(() => {
    container.reset();
    repo = new InMemoryIssueRepository();
    repo.store.set("i1", issue());
  });

  it("正常系: 見出しとリード文から作った指示文で生成し、公開 URL を Issue に持たせる", async () => {
    const generator = new FakeImageGenerator();
    const store = new FakeImageStore();

    const updated = await build(generator, store).execute("i1");

    expect(generator.requests[0]?.prompt).toContain("円、1ドル160円突破");
    expect(generator.requests[0]?.prompt).toContain("日米金利差でドル高円安が進んだ。");
    expect(store.puts[0]?.key).toBe("hero/i1/fixed-id.png");
    expect(updated.heroImageUrl).toBe("https://img.example/hero/i1/fixed-id.png");
  });

  it("正常系: 出所に AI 生成を必ず付ける", async () => {
    // 読者への表示義務があり、後から「これは AI 生成か」を判別する手段が他に無い。
    await build(new FakeImageGenerator(), new FakeImageStore()).execute("i1");

    expect((await repo.findById("i1"))?.heroImageProvenance).toBe(ImageProvenance.AiGenerated);
  });

  it("正常系: 借用画像から差し替えるとクレジットを消す", async () => {
    // AI が描いた絵に他社のクレジットが残ってはいけない。
    repo.store.set("i1", issue("https://cdn.example/borrowed.jpg"));

    const updated = await build(new FakeImageGenerator(), new FakeImageStore()).execute("i1");

    expect(updated.heroImageCredit).toBeNull();
  });

  it("異常系: 画像生成の鍵が無ければ生成を試みずに拒否する", async () => {
    // 鍵が無い＝registry が生成器を返さない。
    await expect(build(null, new FakeImageStore()).execute("i1")).rejects.toThrow(
      /画像を生成できません/,
    );
  });

  it("異常系: 画像の保管先が無ければ生成を試みずに拒否する", async () => {
    // 生成だけできても置き場が無ければ意味が無い（課金だけして捨てることになる）。
    const generator = new FakeImageGenerator();

    await expect(build(generator, new FakeImageStore(false)).execute("i1")).rejects.toThrow(
      /画像を生成できません/,
    );
    expect(generator.requests).toEqual([]);
  });

  it("異常系: 生成に失敗したら Issue を書き換えない", async () => {
    const generator = new FakeImageGenerator(true, new Error("429 Too Many Requests"));

    await expect(build(generator, new FakeImageStore()).execute("i1")).rejects.toThrow(/429/);
    expect((await repo.findById("i1"))?.heroImageUrl).toBeNull();
  });

  it("異常系: Issue が見つからなければ拒否する", async () => {
    await expect(
      build(new FakeImageGenerator(), new FakeImageStore()).execute("missing"),
    ).rejects.toThrow(/イシューが見つかりません/);
  });

  it("正常系: canGenerate は生成器と保管先の両方が使えるときだけ true", async () => {
    expect(await build(new FakeImageGenerator(), new FakeImageStore(true)).canGenerate()).toBe(
      true,
    );
    expect(await build(null, new FakeImageStore(true)).canGenerate()).toBe(false);
    expect(await build(new FakeImageGenerator(), new FakeImageStore(false)).canGenerate()).toBe(
      false,
    );
  });

  it("正常系: 鍵は毎回引き直す（起動時に 1 度だけ判定しない）", async () => {
    // API キーは設定画面から登録・削除できる。起動時の判定を固定すると
    // 「登録したのに導線が出ない」が起きる。
    const registry = new FakeImageGeneratorRegistry(new FakeImageGenerator());
    const usecase = build(null, new FakeImageStore(), registry);

    await usecase.canGenerate();
    await usecase.canGenerate();

    expect(registry.calls).toBe(2);
  });
});
