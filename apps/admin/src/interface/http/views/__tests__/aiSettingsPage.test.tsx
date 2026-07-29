import { describe, expect, it } from "vitest";
import { AiEffort } from "../../../../application/usecases/aiSettings/aiEffort.ts";
import { AiProvider } from "../../../../application/usecases/aiSettings/aiProvider.ts";
import type { AiSettingsView } from "../../../../application/usecases/aiSettings/getAiSettings.ts";
import { AiSettingsPage } from "../AiSettingsPage.tsx";
import { renderPage } from "../render.tsx";

/**
 * 画面に渡す状態を作る。
 * @param overrides - 差し替えたい項目。
 * @returns 表示用の解決結果。
 */
function view(overrides: Partial<AiSettingsView> = {}): AiSettingsView {
  return {
    available: [AiProvider.Anthropic],
    credentials: [
      {
        provider: AiProvider.Anthropic,
        hint: "abcd",
        updatedAt: "2026-07-29T09:15:00Z",
        usable: true,
      },
    ],
    canStoreKeys: true,
    stored: null,
    effective: { provider: AiProvider.Anthropic, model: "claude-opus-5", effort: AiEffort.High },
    ...overrides,
  };
}

/**
 * ページを HTML 文字列へ描画する。
 * @param state - 画面に渡す状態。
 * @returns SSR 済みの HTML。
 */
function render(state: AiSettingsView): string {
  return renderPage(
    { title: "AI 設定", nav: "aiSettings", crumbs: "AI 設定" },
    <AiSettingsPage view={state} />,
  );
}

describe("AiSettingsPage", () => {
  it("正常系: プロバイダごとにキーとモデル選択を同じブロックへまとめる", () => {
    const html = render(view());
    // プロバイダ 3 社ぶんのブロックが出る。
    for (const label of ["Anthropic Claude", "OpenAI", "Google Gemini"]) {
      expect(html).toContain(label);
    }
    // キー入力とモデル選択が同じプロバイダのキーで対応づく。
    expect(html).toContain('id="apiKey-ANTHROPIC"');
    expect(html).toContain('value="ANTHROPIC::claude-opus-5"');
    expect(html).toContain('value="OPENAI::gpt-5.6"');
    expect(html).toContain("このキーで使えるモデル");
  });

  it("正常系: 左右 2 カラムをやめて縦積みにする", () => {
    const html = render(view());
    // グローバル CSS には .grid-2-1 の定義が残るので、マークアップ側の適用だけを見る。
    expect(html).not.toContain('class="grid-2-1"');
  });

  it("正常系: 鍵が無いプロバイダのモデルは選べない", () => {
    const html = render(view({ available: [AiProvider.Anthropic] }));
    expect(html).toContain("OPENAI_API_KEY 未設定のため選べません");
  });

  it("正常系: 選択中のモデルが対応していれば思考の深さを出す", () => {
    const html = render(view());
    expect(html).toContain("思考の深さ（effort）");
    expect(html).toContain('name="effort"');
    expect(html).toContain('value="xhigh"');
  });

  it("異常系: effort 非対応モデルを選んでいるときは選択肢を出さない", () => {
    const html = render(
      view({
        effective: {
          provider: AiProvider.Anthropic,
          model: "claude-haiku-4-5",
          effort: AiEffort.XHigh,
        },
      }),
    );
    expect(html).not.toContain('<select class="select" id="effort"');
    expect(html).toContain("claude-haiku-4-5）は思考の深さ（effort）に非対応です");
    // 設定値は hidden で保持し、対応モデルへ戻したときに選び直さなくてよいようにする。
    expect(html).toContain('type="hidden"');
    expect(html).toContain('value="xhigh"');
  });

  it("異常系: 使えるプロバイダが無ければ保存できず、鍵の登録を促す", () => {
    const html = render(view({ available: [], credentials: [], effective: null }));
    expect(html).toContain("使える AI プロバイダがありません");
    expect(html).toContain("disabled");
  });
});
