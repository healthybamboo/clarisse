import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PipelineSettings } from "../../../../application/pipeline/pipelineSettings.ts";
import { PipelineSettingsPage } from "../PipelineSettingsPage.tsx";

function settings(overrides: Partial<PipelineSettings> = {}): PipelineSettings {
  return { autoPublish: false, passingScore: 80, updatedAt: null, ...overrides };
}

describe("PipelineSettingsPage", () => {
  it("正常系: 自動公開がオフならオフと分かる状態を出す", () => {
    const html = renderToStaticMarkup(<PipelineSettingsPage settings={settings()} />);

    expect(html).toContain("自動公開 オフ");
    expect(html).not.toContain("checked");
  });

  it("正常系: 自動公開がオンならチェックが入る", () => {
    const html = renderToStaticMarkup(
      <PipelineSettingsPage settings={settings({ autoPublish: true })} />,
    );

    expect(html).toContain("自動公開 オン");
    expect(html).toContain("checked");
  });

  it("正常系: 保存済みの合格点を初期選択にする", () => {
    const html = renderToStaticMarkup(
      <PipelineSettingsPage settings={settings({ passingScore: 90 })} />,
    );

    expect(html).toContain('value="90" selected');
  });

  it("正常系: 点数によらず落ちる条件を明記する", () => {
    // 「何点なら通るのか」だけ書くと、リンク切れでも通ると誤解される。
    const html = renderToStaticMarkup(<PipelineSettingsPage settings={settings()} />);

    expect(html).toContain("点数によらず不合格");
  });

  it("正常系: 最終保存時刻を日本時間で出す", () => {
    const html = renderToStaticMarkup(
      <PipelineSettingsPage settings={settings({ updatedAt: "2026-07-29T00:00:00Z" })} />,
    );

    expect(html).toContain("2026-07-29 09:00 JST");
  });
});
