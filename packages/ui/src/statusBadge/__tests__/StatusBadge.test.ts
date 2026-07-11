import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "../StatusBadge";

describe("StatusBadge", () => {
  it("正常系: ok=true で status--ok とラベルを描画する", () => {
    const html = renderToStaticMarkup(
      createElement(StatusBadge, { ok: true, label: "D1 · connected" }),
    );
    expect(html).toContain("status--ok");
    expect(html).toContain("D1 · connected");
  });

  it("異常系: ok=false で status--bad を描画する（ok クラスは付かない）", () => {
    const html = renderToStaticMarkup(
      createElement(StatusBadge, { ok: false, label: "D1 · unreachable" }),
    );
    expect(html).toContain("status--bad");
    expect(html).not.toContain("status--ok");
  });
});
