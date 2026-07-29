import { PublishStatus } from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IssueDeletePage, type IssueDeleteTarget } from "../IssueDeletePage.tsx";

function target(overrides: Partial<IssueDeleteTarget> = {}): IssueDeleteTarget {
  return {
    id: "i1",
    title: "円、1ドル160円突破",
    slug: "yen-160",
    status: PublishStatus.Draft,
    nodeCount: 7,
    opinionMapCount: 1,
    ...overrides,
  };
}

describe("IssueDeletePage", () => {
  it("正常系: 何が消えるかを先に見せる", () => {
    const html = renderToStaticMarkup(<IssueDeletePage target={target()} />);

    expect(html).toContain("円、1ドル160円突破");
    expect(html).toContain("ノード 7 件");
    expect(html).toContain("1 件（記事と一緒に消えます）");
  });

  it("正常系: 公開中なら配信先からも消えることを警告する", () => {
    const html = renderToStaticMarkup(
      <IssueDeletePage target={target({ status: PublishStatus.Published })} />,
    );

    expect(html).toContain("公開中");
    expect(html).toContain("読者向けサイト");
  });

  it("正常系: 下書きなら公開中の警告は出さない", () => {
    const html = renderToStaticMarkup(<IssueDeletePage target={target()} />);

    expect(html).not.toContain('role="alert"');
  });

  it("正常系: 意見マップが無ければ「なし」と出す", () => {
    const html = renderToStaticMarkup(<IssueDeletePage target={target({ opinionMapCount: 0 })} />);

    expect(html).toContain("なし");
  });

  it("正常系: 事象は残ることを明示する", () => {
    // ほかの記事と共有しうるので消さない。ここを黙っていると「全部消えた」と誤解される。
    const html = renderToStaticMarkup(<IssueDeletePage target={target()} />);

    expect(html).toContain("ほかの記事と共有しうるため残します");
  });

  it("正常系: 実行は POST、やめるは編集へ戻る", () => {
    const html = renderToStaticMarkup(<IssueDeletePage target={target()} />);

    expect(html).toContain('action="/issues/i1/delete"');
    expect(html).toContain('href="/issues/i1/edit"');
  });
});
