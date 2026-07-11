import { describe, expect, it } from "vitest";
import { renderStatusPage } from "../statusPage.ts";

describe("renderStatusPage", () => {
  it("正常系: dbOk=true で共有 StatusBadge を connected として描画する", () => {
    const html = renderStatusPage(true);
    expect(html).toContain("<!doctype html>");
    // CSS 側にも .status--ok の定義が入るため、バッジのマークアップで判定する。
    expect(html).toContain('class="status status--ok"');
    expect(html).toContain("MariaDB · connected");
  });

  it("正常系: 共有 UI の CSS（トークンとコンポーネント）をインラインする", () => {
    const html = renderStatusPage(true);
    // theme.css 由来のトークンと styles.css 由来のクラスが両方入っていること。
    expect(html).toContain("--ok:");
    expect(html).toContain(".status__dot");
  });

  it("異常系: dbOk=false で unreachable として描画する（ok のバッジは出ない）", () => {
    const html = renderStatusPage(false);
    expect(html).toContain('class="status status--bad"');
    expect(html).toContain("MariaDB · unreachable");
    expect(html).not.toContain('class="status status--ok"');
  });
});
