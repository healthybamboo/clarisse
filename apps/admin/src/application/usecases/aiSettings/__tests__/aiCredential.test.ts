import "reflect-metadata";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type {
  AiCredentialRepository,
  AiCredentialSummary,
} from "../../../ports/aiCredentialRepository.ts";
import { AiProvider } from "../aiProvider.ts";
import { AiSettingsValidationError } from "../aiSettingsValidationError.ts";
import { DeleteAiCredential } from "../deleteAiCredential.ts";
import { SaveAiCredential } from "../saveAiCredential.ts";

/** テスト用の in-memory キー保管（暗号化は infrastructure の責務なのでここでは平文で持つ）。 */
class InMemoryAiCredentialRepository implements AiCredentialRepository {
  readonly saved = new Map<AiProvider, string>();

  canStore(): boolean {
    return true;
  }

  async listSummaries(): Promise<AiCredentialSummary[]> {
    return [...this.saved].map(([provider, key]) => ({
      provider,
      hint: key.slice(-4),
      updatedAt: "2026-07-22T00:00:00.000Z",
      usable: true,
    }));
  }

  async findApiKey(provider: AiProvider): Promise<string | null> {
    return this.saved.get(provider) ?? null;
  }

  async save(provider: AiProvider, apiKey: string): Promise<void> {
    this.saved.set(provider, apiKey);
  }

  async delete(provider: AiProvider): Promise<void> {
    this.saved.delete(provider);
  }
}

describe("SaveAiCredential / DeleteAiCredential", () => {
  let repo: InMemoryAiCredentialRepository;

  /**
   * fake を登録した子コンテナから両ユースケースを解決する。
   * @returns 解決済みのユースケース。
   */
  function build(): { save: SaveAiCredential; remove: DeleteAiCredential } {
    const c = container.createChildContainer();
    c.register(TOKENS.AI_CREDENTIAL_REPOSITORY, { useValue: repo });
    return { save: c.resolve(SaveAiCredential), remove: c.resolve(DeleteAiCredential) };
  }

  beforeEach(() => {
    repo = new InMemoryAiCredentialRepository();
  });

  it("正常系: キーを前後の空白を落として保管する", async () => {
    await build().save.execute(AiProvider.OpenAI, "  sk-test-0123456789abcdef  ");
    expect(repo.saved.get(AiProvider.OpenAI)).toBe("sk-test-0123456789abcdef");
  });

  it("正常系: 同じプロバイダに再登録すると置き換わる", async () => {
    const { save } = build();
    await save.execute(AiProvider.Gemini, "aaaaaaaaaaaaaaaaaaaa");
    await save.execute(AiProvider.Gemini, "bbbbbbbbbbbbbbbbbbbb");
    expect(repo.saved.get(AiProvider.Gemini)).toBe("bbbbbbbbbbbbbbbbbbbb");
  });

  it("正常系: 削除すると取り出せなくなる", async () => {
    const { save, remove } = build();
    await save.execute(AiProvider.Anthropic, "sk-ant-0123456789abcdef");
    await remove.execute(AiProvider.Anthropic);
    expect(await repo.findApiKey(AiProvider.Anthropic)).toBeNull();
  });

  it("異常系: 空のキーは保管しない", async () => {
    await expect(build().save.execute(AiProvider.OpenAI, "   ")).rejects.toBeInstanceOf(
      AiSettingsValidationError,
    );
    expect(repo.saved.size).toBe(0);
  });

  it("異常系: 短すぎるキー（貼り付け失敗）は保管しない", async () => {
    await expect(build().save.execute(AiProvider.OpenAI, "sk-短い")).rejects.toBeInstanceOf(
      AiSettingsValidationError,
    );
    expect(repo.saved.size).toBe(0);
  });
});
