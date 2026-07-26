import { describe, expect, it } from "vitest";
import { renderPage } from "../render.tsx";

describe("ConsoleShell の実行中オーバーレイ", () => {
  const html = renderPage({ title: "テスト", nav: "issues", crumbs: "テスト" }, <div>本文</div>);

  it("正常系: オーバーレイ要素とラベルを出す（既定は aria-hidden）", () => {
    expect(html).toContain('id="genbusy"');
    expect(html).toContain('id="genbusy-label"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("genbusy-spinner");
  });

  it("正常系: 実行中を検知する最小スクリプトを inline する（生成/配信の宛先を判定）", () => {
    // dangerouslySetInnerHTML の生出力なので、スクリプトの中身がそのまま HTML に入る。
    expect(html).toContain("addEventListener('submit'");
    expect(html).toContain("genbusy--on");
    expect(html).toContain("下書きを生成しています…");
    expect(html).toContain("意見マップを生成しています…");
    // bfcache の戻りで残らないよう pageshow で隠す。
    expect(html).toContain("addEventListener('pageshow'");
  });

  it("正常系: 生成フォームの submit でオーバーレイを出し、無関係な submit では出さない", () => {
    // SSR 出力の生スクリプトを取り出し、スタブ DOM で実行する（エスケープ後の正規表現が
    // 実際に宛先 URL に一致するかを検証する）。
    const script = html.match(/<script[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
    expect(script).toContain("function");

    const label = { textContent: "" };
    const overlay = {
      classes: new Set<string>(),
      classList: {
        add: (c: string) => overlay.classes.add(c),
        remove: (c: string) => overlay.classes.delete(c),
      },
      setAttribute: () => {},
    };
    const listeners: Record<string, (e: unknown) => void> = {};
    const doc = {
      getElementById: (id: string) =>
        id === "genbusy" ? overlay : id === "genbusy-label" ? label : null,
      addEventListener: (type: string, fn: (e: unknown) => void) => {
        listeners[type] = fn;
      },
    };
    const win = { addEventListener: () => {} };
    // biome-ignore lint/security/noGlobalEval: SSR 出力のスクリプトを検証する専用テスト
    new Function("document", "window", "location", script)(doc, win, { pathname: "/" });

    const submit = (action: string) =>
      listeners.submit?.({
        target: { getAttribute: (n: string) => (n === "action" ? action : null) },
      });

    submit("/issues/generate");
    expect(overlay.classes.has("genbusy--on")).toBe(true);
    expect(label.textContent).toContain("生成しています");

    overlay.classes.delete("genbusy--on");
    submit("/issues/i1/meta"); // メタ保存は即時なのでオーバーレイを出さない
    expect(overlay.classes.has("genbusy--on")).toBe(false);
  });
});
