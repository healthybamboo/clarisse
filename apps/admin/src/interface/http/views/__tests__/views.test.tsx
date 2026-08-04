import {
  Category,
  CausalEdge,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Event,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
  Weight,
} from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  DeliveryState,
  type DeliveryStatus,
} from "../../../../application/delivery/deliveryStatus.ts";
import { IssueCommandMapper } from "../../../../application/usecases/issue/mapper/issueCommand.mapper.ts";
import { DashboardPage } from "../DashboardPage.tsx";
import { IssueCreatePage } from "../IssueCreatePage.tsx";
import { IssueEditorPage } from "../IssueEditorPage.tsx";
import { IssuesListPage } from "../IssuesListPage.tsx";

const NEW_NODE_IDS = { cause: "new-cause", future: "new-future" };
/** エディタ描画用のグラフ view-model（sample() の因果マップから組み立てる）。 */
const SAMPLE_GRAPH = new IssueCommandMapper().map(sample()).causalMap;
const NO_FILTER = { q: "", categoryId: "", status: "" };

function category(): Category {
  return new Category({
    id: "c1",
    slug: new Slug("econ"),
    name: { en: "Economy", ja: "経済" },
    colorToken: "cat-econ",
    status: PublishStatus.Published,
  });
}

function node(id: string, position: NodePosition, parentId: string | null = null): CausalNode {
  return new CausalNode({
    id,
    position,
    title: { en: `title ${id}`, ja: `見出し ${id}` },
    description: { en: "", ja: "" },
    confidence: new Confidence(70),
    label: EpistemicLabel.Fact,
    parentId,
    order: 0,
  });
}

function sample(): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Published,
    publishedAt: "2026-07-15T00:00:00Z",
    heroImageUrl: null,
    causalMap: new CausalMap({
      nodes: [
        node("focal", NodePosition.Focal),
        node("cause1", NodePosition.Cause),
        node("cause2", NodePosition.Cause, "cause1"),
      ],
      edges: [
        new CausalEdge({
          id: "e1",
          fromNodeId: "cause1",
          toNodeId: "focal",
          weight: new Weight(0.9),
        }),
      ],
    }),
  });
}

/** 画像を設定済みの Issue（プレビュー・差し替え・削除の表示を確かめる用）。 */
function withHeroImage(): Issue {
  const base = sample();
  return new Issue({
    id: base.id,
    slug: base.slug,
    categoryId: base.categoryId,
    title: base.title,
    lead: base.lead,
    status: base.status,
    publishedAt: base.publishedAt,
    heroImageUrl: "https://img.example/hero.webp",
    causalMap: base.causalMap,
  });
}

describe("IssuesListPage", () => {
  it("正常系: 公開中は編集・再配信・下書きに戻すの導線と追加ボタンを出す", () => {
    const html = renderToStaticMarkup(
      <IssuesListPage issues={[sample()]} total={1} categories={[category()]} filter={NO_FILTER} />,
    );
    expect(html).toContain("/issues/i1/edit");
    expect(html).toContain('action="/issues/i1/publish"'); // 再配信
    expect(html).toContain('action="/issues/i1/unpublish"'); // 下書きに戻す
    expect(html).toContain("yen-160");
    expect(html).toContain("経済");
    expect(html).toContain("/issues/new");
  });

  it("正常系: 下書きは一発で公開できる（メタタブを経由しない）", () => {
    const draft = new Issue({ ...sample(), status: PublishStatus.Draft, publishedAt: null });
    const html = renderToStaticMarkup(
      <IssuesListPage issues={[draft]} total={1} categories={[category()]} filter={NO_FILTER} />,
    );
    // 一覧から状態遷移＋配信までまとめて行う。メタタブ誘導や単発の再配信は出さない。
    expect(html).toContain('action="/issues/i1/go-live"');
    expect(html).toContain("公開する");
    expect(html).not.toContain('action="/issues/i1/publish"');
    expect(html).not.toContain("/issues/i1/edit?tab=meta");
  });

  it("正常系: 因果マップのノード内訳を副見出しに出す", () => {
    const html = renderToStaticMarkup(
      <IssuesListPage issues={[sample()]} total={1} categories={[]} filter={NO_FILTER} />,
    );
    expect(html).toContain("原因2・未来0");
  });

  it("正常系: 絞り込み中は「n / m 件」と条件クリアを出す", () => {
    const html = renderToStaticMarkup(
      <IssuesListPage
        issues={[]}
        total={5}
        categories={[]}
        filter={{ q: "yen", categoryId: "", status: "" }}
      />,
    );
    expect(html).toContain("0 / 5 件");
    expect(html).toContain("条件をクリア");
    expect(html).toContain("条件に一致するイシューがありません");
  });

  it("正常系: 空なら案内文", () => {
    const html = renderToStaticMarkup(
      <IssuesListPage issues={[]} total={0} categories={[]} filter={NO_FILTER} />,
    );
    expect(html).toContain("まだイシューがありません");
  });

  it("異常系: flash 文字列は React が自動エスケープする（XSS 対策）", () => {
    const html = renderToStaticMarkup(
      <IssuesListPage
        issues={[]}
        total={0}
        categories={[]}
        filter={NO_FILTER}
        flash={"<script>alert(1)</script>"}
      />,
    );
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("正常系: 配信済みなら reader の公開ページへ別タブで飛ぶリンクを出す", () => {
    const html = renderToStaticMarkup(
      <IssuesListPage
        issues={[sample()]}
        total={1}
        categories={[category()]}
        filter={NO_FILTER}
        readerBaseUrl="https://stg.clarisse.news"
      />,
    );
    expect(html).toContain('href="https://stg.clarisse.news/issues/yen-160"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noreferrer"');
    expect(html).toContain("公開ページ");
  });

  it("正常系: 下書きには公開ページのリンクを出さない（リンク切れを見せない）", () => {
    const draft = new Issue({ ...sample(), status: PublishStatus.Draft, publishedAt: null });
    const html = renderToStaticMarkup(
      <IssuesListPage
        issues={[draft]}
        total={1}
        categories={[category()]}
        filter={NO_FILTER}
        readerBaseUrl="https://stg.clarisse.news"
      />,
    );
    expect(html).not.toContain("https://stg.clarisse.news/issues/yen-160");
    expect(html).not.toContain("公開ページ");
  });

  it("正常系: reader の基底 URL が未設定なら配信済みでもリンクを出さない", () => {
    const html = renderToStaticMarkup(
      <IssuesListPage issues={[sample()]} total={1} categories={[category()]} filter={NO_FILTER} />,
    );
    expect(html).not.toContain("公開ページ");
  });
});

/** 配信状態の fake を作る。 */
function delivery(state: DeliveryState): DeliveryStatus {
  return {
    state,
    updatedAt: "2026-07-29T10:00:00Z",
    lastPublishedAt: state === DeliveryState.Undelivered ? null : "2026-07-29T09:00:00Z",
  };
}

describe("配信状態バッジ（適用済み / 未適用 / 未配信）", () => {
  it("正常系: 一覧で未適用ならバッジを出し、再配信ボタンを目立たせる", () => {
    const html = renderToStaticMarkup(
      <IssuesListPage
        issues={[sample()]}
        total={1}
        categories={[category()]}
        filter={NO_FILTER}
        deliveryStatuses={new Map([["i1", delivery(DeliveryState.Stale)]])}
      />,
    );
    expect(html).toContain("未適用（要再配信）");
    expect(html).toContain("pill--pending");
    expect(html).toContain('class="btn btn--sm btn--primary" type="submit"');
  });

  it("正常系: 一覧で適用済みなら「適用済み」を出し、再配信ボタンは控えめにする", () => {
    const html = renderToStaticMarkup(
      <IssuesListPage
        issues={[sample()]}
        total={1}
        categories={[category()]}
        filter={NO_FILTER}
        deliveryStatuses={new Map([["i1", delivery(DeliveryState.UpToDate)]])}
      />,
    );
    expect(html).toContain("適用済み");
    expect(html).not.toContain("未適用（要再配信）");
    // 押せない導線は作らない: disabled にせず、控えめな見た目に落とすだけ。
    expect(html).toContain('action="/issues/i1/publish"');
    expect(html).not.toContain("disabled");
  });

  it("正常系: 一覧で未配信なら「未配信」を出す", () => {
    const html = renderToStaticMarkup(
      <IssuesListPage
        issues={[sample()]}
        total={1}
        categories={[category()]}
        filter={NO_FILTER}
        deliveryStatuses={new Map([["i1", delivery(DeliveryState.Undelivered)]])}
      />,
    );
    expect(html).toContain("未配信");
    expect(html).toContain("pill--soft");
  });

  it("正常系: 配信状態が未取得ならバッジを出さない", () => {
    const html = renderToStaticMarkup(
      <IssuesListPage issues={[sample()]} total={1} categories={[category()]} filter={NO_FILTER} />,
    );
    expect(html).not.toContain("適用済み");
    expect(html).not.toContain("未適用");
    expect(html).not.toContain("未配信");
  });

  it("正常系: 画像があるときは生成を確認画面へ回す（いきなり置き換えない）", () => {
    // admin はクライアント JS を出さないので確認ダイアログを挟めない。削除と同じく 1 画面で挟む。
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={withHeroImage()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={{ cause: "n1", future: "n2" }}
        newEdgeId="e1"
        aiEnabled={false}
        canUploadImage={true}
        canGenerateImage={true}
      />,
    );

    // 画面遷移させず、`:target` で開くポップアップに寄せる。
    expect(html).toContain('href="#hero-generate-confirm"');
    expect(html).toContain('id="hero-generate-confirm"');
    expect(html).toContain("いまの画像は置き換わります");
    expect(html).toContain("置き換えて生成する");
  });

  it("正常系: AI 画像生成が使えるなら生成ボタンを出す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={{ cause: "n1", future: "n2" }}
        newEdgeId="e1"
        aiEnabled={false}
        canUploadImage={true}
        canGenerateImage={true}
      />,
    );

    // 画像が無い回は失うものが無いので、確認を挟まずそのまま生成して保存する。
    expect(html).toContain("AI で画像を作る");
    expect(html).toContain('action="/issues/i1/hero/generate"');
    expect(html).not.toContain('id="hero-generate-confirm"');
  });

  it("正常系: AI 画像生成が使えなくても、何を設定すれば使えるかは出す", () => {
    // 丸ごと隠すと「機能が無い」と読めてしまい、設定すれば使えることに気づけない。
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={{ cause: "n1", future: "n2" }}
        newEdgeId="e1"
        aiEnabled={false}
        canUploadImage={true}
        canGenerateImage={false}
      />,
    );

    expect(html).not.toContain('action="/issues/i1/hero/generate"');
    expect(html).toContain("OpenAI の API キー");
    expect(html).toContain('href="/settings/ai"');
  });

  it("正常系: 画像の保持先 URL を出す（画像が出ないときに切り分けられるように）", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={withHeroImage()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={{ cause: "n1", future: "n2" }}
        newEdgeId="e1"
        aiEnabled={false}
        canUploadImage={true}
        canGenerateImage={false}
      />,
    );

    expect(html).toContain("https://img.example/hero.webp");
    // 属性名の大小は HTML では区別されない。R2/CDN が referer で弾く配信設定でも読めること。
    expect(html.toLowerCase()).toContain('referrerpolicy="no-referrer"');
  });

  it("正常系: 出所を手で設定するフォームを出す", () => {
    // AI 生成の導線が付ける出所はあくまで既定。別ツールで作った AI 画像にも印を付けられる必要がある。
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={withHeroImage()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={{ cause: "n1", future: "n2" }}
        newEdgeId="e1"
        aiEnabled={false}
        canUploadImage={true}
        canGenerateImage={false}
      />,
    );

    expect(html).toContain('action="/issues/i1/hero/provenance"');
    // 既定の select ではなく、選択肢が一目で見える形で並べる。
    expect(html).toContain('type="radio"');
    expect(html).toContain('name="provenance"');
    expect(html).toContain("フリー素材");
    expect(html).not.toContain('<select name="provenance"');
  });

  it("正常系: エディタで未適用ならバッジを出す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        canUploadImage={false}
        canGenerateImage={false}
        aiEnabled={false}
        delivery={delivery(DeliveryState.Stale)}
      />,
    );
    expect(html).toContain("未適用（要再配信）");
    expect(html).toContain("配信キャッシュへ publish");
  });

  it("正常系: エディタで適用済みならバッジが「適用済み」になり publish は上書き表記になる", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        canUploadImage={false}
        canGenerateImage={false}
        aiEnabled={false}
        delivery={delivery(DeliveryState.UpToDate)}
      />,
    );
    expect(html).toContain("適用済み");
    expect(html).not.toContain("未適用（要再配信）");
    expect(html).toContain("同じ内容で再配信");
  });

  it("正常系: エディタで配信状態が未取得ならバッジを出さない", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        canUploadImage={false}
        canGenerateImage={false}
        aiEnabled={false}
      />,
    );
    expect(html).not.toContain("適用済み");
    expect(html).not.toContain("未適用");
  });
});

describe("IssueEditorPage", () => {
  it("正常系: 因果タブのインスペクタから、その事象を中心にした編集へ潜れる", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="causal"
        selectedNodeId="cause1"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    expect(html).toContain('href="/events/cause1/edit"');
    expect(html).toContain("この事象を中心に見る");
    // イシュー編集の操作 URL は変わらない（宛先だけを共有コンポーネントに渡している）。
    expect(html).toContain('action="/issues/i1/nodes/cause1"');
  });

  it("正常系: 焦点ノードには「中心に見る」導線を出さない（既に中心なので）", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="causal"
        selectedNodeId="focal"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    expect(html).not.toContain("この事象を中心に見る");
  });

  it("正常系: 配信済みならヘッダに reader の公開ページへのリンクを出す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
        readerBaseUrl="https://clarisse.news/"
      />,
    );
    expect(html).toContain('href="https://clarisse.news/issues/yen-160"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noreferrer"');
    expect(html).toContain("公開ページ");
  });

  it("正常系: 下書きのときはヘッダに公開ページのリンクを出さない", () => {
    const draft = new Issue({ ...sample(), status: PublishStatus.Draft, publishedAt: null });
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={draft}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
        readerBaseUrl="https://clarisse.news"
      />,
    );
    expect(html).not.toContain("https://clarisse.news/issues/yen-160");
    expect(html).not.toContain("公開ページ");
  });

  it("正常系: メタタブは構造化フィールドを出し、生 JSON の入力欄を出さない", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    expect(html).toContain('action="/issues/i1/meta"');
    expect(html).toContain('name="titleJa"');
    expect(html).toContain('name="leadEn"');
    expect(html).toContain('name="categoryId"');
    expect(html).not.toContain('name="payload"');
  });

  it("正常系: メタタブは本文（タイトル/リード文）と短い項目をパネルで分け、リード文を広く取る", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    // 本文と短い項目（カテゴリ・状態など）を別パネルにまとめる。
    expect(html).toContain("<h2>本文</h2>");
    expect(html).toContain("<h2>分類と公開</h2>");
    // リード文は横幅いっぱい＋行数を確保した textarea。
    expect(html).toContain("textarea textarea--tall");
    // i18n の各入力は言語が分かるようにラベルを持つ。
    expect(html).toContain('aria-label="タイトル 日本語"');
    expect(html).toContain('aria-label="リード文 English"');
  });

  it("正常系: メタタブは R2 設定済みなら画像の入稿フォームを平易な文言で出す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={true}
        canGenerateImage={false}
      />,
    );
    // 専門用語（ヒーロー画像）はやめて「記事の画像」「見出し画像」で説明する。
    expect(html).toContain("記事の画像");
    expect(html).toContain("見出し画像");
    expect(html).not.toContain("ヒーロー");
    expect(html).toContain("multipart/form-data");
    expect(html).toContain('action="/issues/i1/hero"');
    expect(html).toContain('type="file"');
    expect(html).toContain("画像を選ぶ");
  });

  it("正常系: ファイル選択は data-autosubmit で自動送信し、JS 無効用の送信ボタンも残す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={true}
        canGenerateImage={false}
      />,
    );
    expect(html).toContain("data-autosubmit=");
    expect(html).toContain("選ぶとそのままアップロードされます");
    // JS 無効でも 2 段階で入稿できるよう、送信ボタンは HTML に残す（JS 有効時だけ隠す）。
    expect(html).toContain("data-autosubmit-fallback=");
    expect(html).toContain("アップロード");
  });

  it("正常系: 画像がある場合はプレビュー・差し替え・削除の導線を出す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={withHeroImage()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={true}
        canGenerateImage={false}
      />,
    );
    expect(html).toContain('src="https://img.example/hero.webp"');
    expect(html).toContain("画像を選んで差し替える");
    expect(html).toContain('action="/issues/i1/hero/delete"');
    expect(html).toContain("画像を削除");
  });

  it("正常系: R2 未設定なら入稿フォームを出さず理由を出す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[category()]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    expect(html).toContain("R2");
    expect(html).not.toContain("multipart/form-data");
  });

  it("正常系: 因果マップタブは原因・注目・未来と追加フォームを出す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[]}
        tab="causal"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    expect(html).toContain("原因 — なぜ起きたか");
    expect(html).toContain("注目 — 見出しノード");
    expect(html).toContain("未来 — この先");
    expect(html).toContain('action="/issues/i1/nodes"');
    expect(html).toContain("new-cause");
    expect(html).toContain("new-future");
  });

  it("正常系: AI が使えるとき因果マップタブに「AI で広げる」を原因/未来に出す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[]}
        tab="causal"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={true}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    expect(html).toContain('action="/issues/i1/expand"');
    expect(html).toContain("AI で原因を広げる");
    expect(html).toContain("AI で未来を広げる");
    expect(html).toContain(`value="${NodePosition.Cause}"`);
    expect(html).toContain(`value="${NodePosition.Future}"`);
  });

  it("正常系: AI が使えないときは「AI で広げる」を出さない", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[]}
        tab="causal"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    expect(html).not.toContain('action="/issues/i1/expand"');
    expect(html).not.toContain("AI で原因を広げる");
  });

  it("正常系: 因果マップタブは既存事象を検索する GET フォームを出す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[]}
        tab="causal"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    expect(html).toContain("既存の事象をリンク");
    expect(html).toContain('action="/issues/i1/edit"');
    expect(html).toContain('name="linkQuery"');
  });

  it("正常系: 検索結果は原因/未来どちらでもリンクできる POST を出す", () => {
    const found = new Event({
      id: "ev-shared",
      slug: new Slug("ev-shared"),
      title: { en: "Shared event", ja: "共有事象" },
      description: { en: "", ja: "" },
      confidence: new Confidence(66),
      label: EpistemicLabel.Fact,
      status: PublishStatus.Draft,
      occurredAt: null,
    });
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[]}
        tab="causal"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
        linkQuery="shared"
        linkResults={[found]}
      />,
    );
    expect(html).toContain("共有事象");
    expect(html).toContain('action="/issues/i1/link-event"');
    expect(html).toContain('value="ev-shared"');
    expect(html).toContain(`value="${NodePosition.Cause}"`);
    expect(html).toContain(`value="${NodePosition.Future}"`);
    expect(html).toContain("原因にリンク");
    expect(html).toContain("未来にリンク");
  });

  it("正常系: 検索して 0 件なら一致なしの案内を出す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[]}
        tab="causal"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
        linkQuery="zzz"
        linkResults={[]}
      />,
    );
    expect(html).toContain("一致する事象がありません");
  });

  it("正常系: ノードを選ぶとインスペクタに編集フォームとエッジを出す", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[]}
        tab="causal"
        selectedNodeId="cause1"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    expect(html).toContain('action="/issues/i1/nodes/cause1"');
    expect(html).toContain('action="/issues/i1/nodes/cause1/delete"');
    expect(html).toContain('action="/issues/i1/edges/e1/delete"');
    expect(html).toContain("w 0.90");
  });

  it("正常系: インスペクタは日英を CSS タブで切り替え、両言語の入力を同時に持つ", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[]}
        tab="causal"
        selectedNodeId="cause1"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    // CSS だけのタブ（ラジオ + パネル）。JS なしで切り替えるためのラジオがある。
    expect(html).toContain("日本語");
    expect(html).toContain("English");
    expect(html).toContain('class="langtabs-radio langtabs-radio--ja"');
    // 日英の入力は両方 DOM にあり、どちらも通常の（hidden でない）入力として送信される。
    expect(html).toContain('name="titleJa"');
    expect(html).toContain('name="descriptionJa"');
    expect(html).toContain('name="titleEn"');
    expect(html).toContain('name="descriptionEn"');
    // URL 駆動ではないので lang クエリは使わない。
    expect(html).not.toContain("lang=en");
  });

  it("正常系: 焦点ノードは削除フォームを出さない", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[]}
        tab="causal"
        selectedNodeId="focal"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
      />,
    );
    expect(html).not.toContain('action="/issues/i1/nodes/focal/delete"');
  });

  it("異常系: 失敗理由を alert ロールで表示する", () => {
    const html = renderToStaticMarkup(
      <IssueEditorPage
        issue={sample()}
        graph={SAMPLE_GRAPH}
        categories={[]}
        tab="meta"
        newNodeIds={NEW_NODE_IDS}
        newEdgeId="new-edge"
        aiEnabled={false}
        canUploadImage={false}
        canGenerateImage={false}
        error="focal-count"
      />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("focal-count");
  });
});

describe("IssueCreatePage", () => {
  it("正常系: メタ入力と採番済みの焦点ノード ID を hidden で持つ", () => {
    const html = renderToStaticMarkup(
      <IssueCreatePage
        categories={[category()]}
        values={{
          id: "i9",
          focalNodeId: "n9",
          slug: "",
          categoryId: "c1",
          titleEn: "",
          titleJa: "",
          leadEn: "",
          leadJa: "",
          status: PublishStatus.Draft,
        }}
      />,
    );
    expect(html).toContain('action="/issues"');
    expect(html).toContain('name="focalNodeId"');
    expect(html).toContain('value="n9"');
    expect(html).toContain("経済");
  });
});

describe("DashboardPage", () => {
  it("正常系: 実データの件数と死活バッジ、コンテンツへの導線を出す", () => {
    const html = renderToStaticMarkup(
      <DashboardPage
        issues={[sample()]}
        categories={[category()]}
        outletCount={3}
        regionCount={2}
        dbOk={true}
      />,
    );
    expect(html).toContain("MariaDB");
    expect(html).toContain("/issues");
    expect(html).toContain("イシュー総数");
    expect(html).toContain("公開状態の内訳");
  });
});
