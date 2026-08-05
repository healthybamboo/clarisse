import { NodePosition, PublishStatus } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { Hono } from "hono";
import { GenerationJobKind } from "../../../application/jobs/generationJobKind.ts";
import type { Clock } from "../../../application/ports/clock.ts";
import type { OpinionMapDraftGeneratorRegistry } from "../../../application/ports/opinionMapDraftGeneratorRegistry.ts";
import type { GetAiSettings } from "../../../application/usecases/aiSettings/getAiSettings.ts";
import type { GetCategories } from "../../../application/usecases/category/getCategories.ts";
import type { GetIssueDeliveryStatus } from "../../../application/usecases/delivery/getIssueDeliveryStatus.ts";
import type { GetIssueDeliveryStatuses } from "../../../application/usecases/delivery/getIssueDeliveryStatuses.ts";
import type { GetOpinionMapDeliveryStatus } from "../../../application/usecases/delivery/getOpinionMapDeliveryStatus.ts";
import type { EnqueueGenerationJob } from "../../../application/usecases/generationJob/enqueueGenerationJob.ts";
import type { CreateIssueDraft } from "../../../application/usecases/issue/createIssueDraft.ts";
import type { DeleteCausalEdge } from "../../../application/usecases/issue/deleteCausalEdge.ts";
import type { DeleteCausalNode } from "../../../application/usecases/issue/deleteCausalNode.ts";
import type { DeleteIssue } from "../../../application/usecases/issue/deleteIssue.ts";
import type { DiscoverTrends } from "../../../application/usecases/issue/discoverTrends.ts";
import type { ExpandEvent } from "../../../application/usecases/issue/expandEvent.ts";
import type { GenerateIssueDraft } from "../../../application/usecases/issue/generateIssueDraft.ts";
import type { GenerateIssueDrafts } from "../../../application/usecases/issue/generateIssueDrafts.ts";
import type { GenerateIssueHeroImage } from "../../../application/usecases/issue/generateIssueHeroImage.ts";
import type { GetIssue } from "../../../application/usecases/issue/getIssue.ts";
import { summarizeIssueDraftBatch } from "../../../application/usecases/issue/issueDraftBatchSummary.ts";
import type { LinkExistingEvent } from "../../../application/usecases/issue/linkExistingEvent.ts";
import type { IssueCommandMapper } from "../../../application/usecases/issue/mapper/issueCommand.mapper.ts";
import type { PublishIssueNow } from "../../../application/usecases/issue/publishIssueNow.ts";
import type { PublishIssues } from "../../../application/usecases/issue/publishIssues.ts";
import type { RepublishIssues } from "../../../application/usecases/issue/republishIssues.ts";
import type { SaveCausalEdge } from "../../../application/usecases/issue/saveCausalEdge.ts";
import type { SaveCausalNode } from "../../../application/usecases/issue/saveCausalNode.ts";
import type { SearchEvents } from "../../../application/usecases/issue/searchEvents.ts";
import type { SearchIssues } from "../../../application/usecases/issue/searchIssues.ts";
import type { SetIssueHeroImage } from "../../../application/usecases/issue/setIssueHeroImage.ts";
import type { SetIssueHeroImageProvenance } from "../../../application/usecases/issue/setIssueHeroImageProvenance.ts";
import type { UnpublishIssue } from "../../../application/usecases/issue/unpublishIssue.ts";
import type { UpdateIssueMeta } from "../../../application/usecases/issue/updateIssueMeta.ts";
import type { DeleteOpinionMap } from "../../../application/usecases/opinionMap/deleteOpinionMap.ts";
import type { GenerateOpinionMapDraft } from "../../../application/usecases/opinionMap/generateOpinionMapDraft.ts";
import type { GetOpinionMap } from "../../../application/usecases/opinionMap/getOpinionMap.ts";
import type { GetOpinionMaps } from "../../../application/usecases/opinionMap/getOpinionMaps.ts";
import type { PublishOpinionMap } from "../../../application/usecases/opinionMap/publishOpinionMap.ts";
import type { UpdateOpinionMap } from "../../../application/usecases/opinionMap/updateOpinionMap.ts";
import type { GetOutlets } from "../../../application/usecases/outlet/getOutlets.ts";
import type { GetRegions } from "../../../application/usecases/region/getRegions.ts";
import { formatError } from "../errorMessage.ts";
import {
  CausalEdgeInputSchema,
  CausalNodeInputSchema,
  ExpandEventInputSchema,
  HeroImageProvenanceInputSchema,
  IssueFilterInputSchema,
  IssueMetaInputSchema,
  LinkExistingEventInputSchema,
  parseSourceCommands,
} from "../schemas/issueEditorInput.schema.ts";
import {
  IssueGenerationInputSchema,
  NODE_COUNT_OPTIONS,
} from "../schemas/issueGenerationInput.schema.ts";
import { parseOpinionMapEdit } from "../schemas/opinionMapEditInput.schema.ts";
import { OpinionMapGenerationInputSchema } from "../schemas/opinionMapGenerationInput.schema.ts";
import { IssueCreatePage } from "../views/IssueCreatePage.tsx";
import { IssueDeletePage } from "../views/IssueDeletePage.tsx";
import { IssueEditorPage, type IssueEditorTab } from "../views/IssueEditorPage.tsx";
import { IssueGeneratePage } from "../views/IssueGeneratePage.tsx";
import { IssuesListPage } from "../views/IssuesListPage.tsx";
import { IssueTrendsPage } from "../views/IssueTrendsPage.tsx";
import { OpinionMapDetailPage } from "../views/OpinionMapDetailPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * Issue オーサリングのルート束が要求するユースケース。
 * @property searchIssues 一覧取得（絞り込み付き）。
 * @property getIssue 単体取得（編集プリフィル）。
 * @property commandMapper Issue → コマンド（エディタ描画用のグラフ view-model を作る）。
 * @property getCategories カテゴリ選択肢の取得。
 * @property getRegions 地域選択肢の取得（トレンドをどの国から拾うか）。
 * @property createIssueDraft メタだけの下書き作成。
 * @property updateIssueMeta メタ更新。
 * @property saveCausalNode 因果ノードの upsert。
 * @property searchEvents 既存事象の検索（リンク候補の提示）。
 * @property linkExistingEvent 既存事象を原因/未来としてリンク。
 * @property expandEvent 焦点事象を起点に AI で原因/未来を広げる。
 * @property deleteCausalNode 因果ノードの削除。
 * @property saveCausalEdge 因果エッジの upsert。
 * @property deleteCausalEdge 因果エッジの削除。
 * @property publishIssues 配信キャッシュ（D1）へ publish（公開済みの再配信）。
 * @property publishIssueNow 一覧から一発で公開（状態遷移＋D1 反映）。
 * @property unpublishIssue 一覧から一発で下書きに戻す（状態遷移＋D1 から除去）。
 * @property deleteIssue 記事の削除（意見マップも一緒に消す。D1 から取り下げてから）。
 * @property republishIssues 公開済みを一括で再 publish（投影の作り直し）。
 * @property getIssueDeliveryStatuses 一覧に出す配信状態（適用済み/未適用/未配信）の一括取得。
 * @property getIssueDeliveryStatus 編集画面に出す配信状態の取得。
 * @property clock 現在時刻の採取口（公開時刻の付与に使う。`new Date()` を直接呼ばない）。
 * @property setHeroImage ヒーロー画像の入稿/削除。
 * @property generateHeroImage ヒーロー画像の AI 生成。
 * @property setHeroImageProvenance ヒーロー画像の出所（AI 生成など）の手動設定。
 * @property canUploadImage 画像保管（R2）が設定済みで入稿できるか。
 * @property readerBaseUrl reader（公開ページ）の基底 URL（`READER_BASE_URL` 由来）。未設定なら `null`
 *   で、公開ページへのプレビュー導線を出さない。
 * @property enqueueGenerationJob 生成をバックグラウンド実行として積むユースケース（「バックグラウンド
 *   で生成」を選んだときだけ使う。同期実行の既存導線はそのまま残す）。
 * @property ai AI オーサリング支援。使えるかどうかは**リクエストごと**に解決する
 *   （API キーは設定画面から登録・削除できるので、起動時の判定を固定できない）。
 */
export interface IssueRouteDeps {
  searchIssues: SearchIssues;
  getIssue: GetIssue;
  commandMapper: IssueCommandMapper;
  getCategories: GetCategories;
  getRegions: GetRegions;
  createIssueDraft: CreateIssueDraft;
  updateIssueMeta: UpdateIssueMeta;
  saveCausalNode: SaveCausalNode;
  searchEvents: SearchEvents;
  linkExistingEvent: LinkExistingEvent;
  expandEvent: ExpandEvent;
  deleteCausalNode: DeleteCausalNode;
  saveCausalEdge: SaveCausalEdge;
  deleteCausalEdge: DeleteCausalEdge;
  publishIssues: PublishIssues;
  publishIssueNow: PublishIssueNow;
  unpublishIssue: UnpublishIssue;
  deleteIssue: DeleteIssue;
  republishIssues: RepublishIssues;
  getIssueDeliveryStatuses: GetIssueDeliveryStatuses;
  getIssueDeliveryStatus: GetIssueDeliveryStatus;
  clock: Clock;
  setHeroImage: SetIssueHeroImage;
  generateHeroImage: GenerateIssueHeroImage;
  setHeroImageProvenance: SetIssueHeroImageProvenance;
  canUploadImage: boolean;
  readerBaseUrl: string | null;
  enqueueGenerationJob: EnqueueGenerationJob;
  ai: IssueAiDeps;
  opinion: IssueOpinionDeps;
}

/**
 * イシュー編集の「意見マップ」タブが要求する依存。トピック選択は無く、対象は編集中の issue。
 * @property generate 論点から意見マップの下書きを生成するユースケース。
 * @property publish 意見マップを D1 へ配信するユースケース。
 * @property getOpinionMaps 焦点事象に紐づく意見マップ一覧の取得。
 * @property getOne 意見マップ 1 件の取得（詳細/編集のプリフィル）。
 * @property update 意見マップ詳細（論点・軸・立場）の編集保存。
 * @property remove 意見マップの削除（D1 から取り下げ＋編集元から削除）。
 * @property getDeliveryStatus 意見マップの配信状態（適用済み/未適用/未配信）の取得。
 * @property getOutlets 立場に使える登録済み媒体の取得（詳細編集の選択肢）。
 * @property registry 意見マップ生成器（Anthropic 専用）。生成の可否判定に使う。
 */
export interface IssueOpinionDeps {
  generate: GenerateOpinionMapDraft;
  publish: PublishOpinionMap;
  getOpinionMaps: GetOpinionMaps;
  getOne: GetOpinionMap;
  update: UpdateOpinionMap;
  remove: DeleteOpinionMap;
  getDeliveryStatus: GetOpinionMapDeliveryStatus;
  getOutlets: GetOutlets;
  registry: OpinionMapDraftGeneratorRegistry;
}

/** 使えるプロバイダ/モデルが無いときに設定画面へ送るときの案内。 */
const NO_MODEL_FLASH = "AI 生成にはモデルの選択と API キーの登録が必要です";

/**
 * AI 生成の導線が要求する依存。
 * @property generateIssueDraft 主題から下書きを生成するユースケース。
 * @property generateIssueDrafts 複数の主題から下書きをまとめて生成するユースケース（直列）。
 * @property discoverTrends いまの話題を Web 検索で拾うユースケース（トレンドから作る）。
 * @property getAiSettings 使用するプロバイダ・モデルの解決（画面に出す）。
 */
export interface IssueAiDeps {
  generateIssueDraft: GenerateIssueDraft;
  generateIssueDrafts: GenerateIssueDrafts;
  discoverTrends: DiscoverTrends;
  getAiSettings: GetAiSettings;
}

/** 一覧画面の外枠（パンくず・現在地）。 */
const LIST_PAGE = { title: "コンテンツ", nav: "issues", crumbs: <b>コンテンツ</b> } as const;

/**
 * フォーム値（`string | File`）を文字列として読む。
 * @param value - `parseBody()` の値。
 * @returns 文字列。未指定・ファイルなら空文字。
 */
function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * `parseBody({ all: true })` の値を文字列配列として読む（複数選択のチェックボックス向け）。
 * @param value - `parseBody()` の値（`string` か配列、または未指定）。
 * @returns 文字列だけを取り出した配列。該当が無ければ空配列。
 */
function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === "string");
  return typeof value === "string" ? [value] : [];
}

/** 「バックグラウンドで生成」を表すフォーム値。ビューの送信ボタンと一致させる。 */
const BACKGROUND_MODE = "background";

/**
 * 送信されたフォームが「バックグラウンドで生成」を選んでいるかを判定する。
 *
 * 同じフォームに送信ボタンを 2 つ置き、押されたボタンの `name="mode"` で分岐する（JS 不要）。
 * @param body - `parseBody()` の結果。
 * @returns バックグラウンド実行なら `true`。既定（同期実行）は `false`。
 */
function wantsBackground(body: Record<string, unknown>): boolean {
  return asString(body.mode) === BACKGROUND_MODE;
}

/** ジョブを積んだあとに出す案内（ブラウザを閉じてよいことを明示する）。 */
const QUEUED_FLASH =
  "バックグラウンドで生成を開始しました。このタブを閉じても処理は続きます（終わると通知が飛びます）。";

/**
 * まとめ生成の対象からジョブの表示名を組み立てる。
 * @param topics - 生成する主題（投入順）。
 * @returns 一覧に出す 1 行の表示名。
 */
function labelForTopics(topics: readonly string[]): string {
  const [head, ...rest] = topics;
  if (head === undefined) return "（対象なし）";
  return rest.length === 0 ? head : `${head} ほか ${rest.length} 件`;
}

/**
 * クエリ文字列の `tab` を既知のタブへ解決する。
 * @param value - `?tab=` の値。
 * @returns 既知なら該当タブ、それ以外は `meta`。
 */
function toTab(value: string | undefined): IssueEditorTab {
  if (value === "causal") return "causal";
  if (value === "opinion") return "opinion";
  return "meta";
}

/**
 * Issue のオーサリング UI ルータを組み立てる（薄く: parse → ユースケース 1 つ → React 描画）。
 * @param deps - 注入されるユースケース（{@link IssueRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function issuesRoutes(deps: IssueRouteDeps): Hono {
  const router = new Hono();

  /**
   * 編集画面を描く（POST 後の差し戻しでも使う）。
   * @param issueId - 対象の Issue ID。
   * @param query - `tab` / `node` / `flash` / `error` のクエリ。
   * @returns 描画済み HTML と HTTP ステータス。
   */
  const renderEditor = async (
    issueId: string,
    query: {
      tab?: string;
      node?: string;
      flash?: string;
      error?: string;
      linkQuery?: string;
    },
  ): Promise<{ html: string; status: 200 | 404 }> => {
    const issue = await deps.getIssue.execute(issueId);
    if (!issue) {
      const html = renderPage(
        LIST_PAGE,
        <IssuesListPage
          issues={[]}
          total={0}
          categories={[]}
          filter={{ q: "", categoryId: "", status: "" }}
          flash={`イシューが見つかりません: ${issueId}`}
        />,
      );
      return { html, status: 404 };
    }
    // 画像生成の可否は**リクエストごとに**解決する（API キーは設定画面から登録・削除できるので、
    // 起動時の判定を固定すると「登録したのに導線が出ない」が起きる）。
    const [categories, settings, canGenerateImage] = await Promise.all([
      deps.getCategories.execute(),
      deps.ai.getAiSettings.execute(),
      deps.generateHeroImage.canGenerate(),
    ]);
    // エディタ描画用のグラフ view-model（domain CausalMap を経由せずビューへ渡す）。
    const graph = deps.commandMapper.map(issue).causalMap;
    // 「既存事象を検索してリンク」は linkQuery があるときだけ検索する（既にこの地図にある事象は除く）。
    const linkResults =
      query.linkQuery !== undefined
        ? (await deps.searchEvents.execute(query.linkQuery)).filter(
            (event) => !graph.nodes.some((node) => node.id === event.id),
          )
        : undefined;
    // 意見マップタブのときだけ、この issue の焦点事象に紐づく意見マップと生成可否を読む。
    const openingOpinion = toTab(query.tab) === "opinion";
    const opinionMaps =
      openingOpinion && issue.focalEventId
        ? await deps.opinion.getOpinionMaps.execute(issue.focalEventId)
        : [];
    const opinionAiEnabled = openingOpinion ? (await deps.opinion.registry.find()) !== null : false;
    // 「編集内容が配信に載っているか」をヘッダのバッジで示す（意見マップは開いているときだけ引く）。
    const delivery = await deps.getIssueDeliveryStatus.execute(issueId);
    const firstOpinionMap = opinionMaps[0];
    const opinionDelivery = firstOpinionMap
      ? await deps.opinion.getDeliveryStatus.execute(firstOpinionMap.id)
      : null;
    const html = renderPage(
      {
        title: t(issue.title, "ja") || issue.slug.value,
        nav: "issues",
        crumbs: (
          <>
            <a href="/issues">コンテンツ</a> › <b>{issue.slug.value}</b>
          </>
        ),
      },
      <IssueEditorPage
        issue={issue}
        graph={deps.commandMapper.map(issue).causalMap}
        categories={categories}
        tab={toTab(query.tab)}
        selectedNodeId={query.node}
        newNodeIds={{ cause: crypto.randomUUID(), future: crypto.randomUUID() }}
        newEdgeId={crypto.randomUUID()}
        canUploadImage={deps.canUploadImage}
        canGenerateImage={canGenerateImage}
        aiEnabled={settings.effective !== null}
        readerBaseUrl={deps.readerBaseUrl}
        linkQuery={query.linkQuery}
        linkResults={linkResults}
        delivery={delivery}
        opinionMap={firstOpinionMap ?? null}
        opinionDelivery={opinionDelivery}
        newOpinionId={crypto.randomUUID()}
        opinionAiEnabled={opinionAiEnabled}
        flash={query.flash}
        error={query.error}
      />,
    );
    return { html, status: 200 };
  };

  router.get("/issues", async (c) => {
    const filter = IssueFilterInputSchema.parse(c.req.query());
    const [{ issues, total, draftTotal }, categories, settings, deliveryStatuses] =
      await Promise.all([
        deps.searchIssues.execute(filter),
        deps.getCategories.execute(),
        deps.ai.getAiSettings.execute(),
        deps.getIssueDeliveryStatuses.execute(),
      ]);
    return c.html(
      renderPage(
        // バッジは下書きの件数。絞り込み前の全件から数えるので、検索しても数が動かない。
        { ...LIST_PAGE, draftCount: draftTotal },
        <IssuesListPage
          issues={issues}
          total={total}
          categories={categories}
          filter={{
            q: c.req.query("q") ?? "",
            categoryId: c.req.query("categoryId") ?? "",
            status: c.req.query("status") ?? "",
          }}
          deliveryStatuses={deliveryStatuses}
          aiEnabled={settings.effective !== null}
          readerBaseUrl={deps.readerBaseUrl}
          flash={c.req.query("flash")}
          error={c.req.query("error")}
        />,
      ),
    );
  });

  router.get("/issues/new", async (c) => {
    const categories = await deps.getCategories.execute();
    return c.html(
      renderPage(
        {
          title: "イシューを追加",
          nav: "issues",
          crumbs: (
            <>
              <a href="/issues">コンテンツ</a> › <b>追加</b>
            </>
          ),
        },
        <IssueCreatePage
          categories={categories}
          values={{
            id: crypto.randomUUID(),
            focalNodeId: crypto.randomUUID(),
            slug: "",
            categoryId: categories[0]?.id ?? "",
            titleEn: "",
            titleJa: "",
            leadEn: "",
            leadJa: "",
            status: PublishStatus.Draft,
          }}
        />,
      ),
    );
  });

  /**
   * AI 生成画面の外枠（パンくず・現在地）。
   */
  const generatePage = {
    title: "AI でイシューを作る",
    nav: "issues",
    crumbs: (
      <>
        <a href="/issues">コンテンツ</a> › <b>AI で作る</b>
      </>
    ),
  } as const;

  router.get("/issues/generate", async (c) => {
    // 画像生成の可否は**リクエストごとに**解決する（API キーは設定画面から登録・削除できるので、
    // 起動時の判定を固定すると「登録したのに導線が出ない」が起きる）。
    const [categories, settings, canGenerateImage] = await Promise.all([
      deps.getCategories.execute(),
      deps.ai.getAiSettings.execute(),
      deps.generateHeroImage.canGenerate(),
    ]);
    if (!settings.effective) {
      return c.redirect(`/settings/ai?flash=${NO_MODEL_FLASH}`);
    }
    return c.html(
      renderPage(
        generatePage,
        <IssueGeneratePage
          categories={categories}
          countOptions={NODE_COUNT_OPTIONS}
          settings={settings.effective}
          values={{
            id: crypto.randomUUID(),
            categoryId: categories[0]?.id ?? "",
            topic: "",
            context: "",
            causeCount: 3,
            futureCount: 3,
          }}
        />,
      ),
    );
  });

  /** トレンド一覧画面の外枠（パンくず・現在地）。 */
  const trendsPage = {
    title: "トレンドから作る",
    nav: "issues",
    crumbs: (
      <>
        <a href="/issues">コンテンツ</a> › <b>トレンドから作る</b>
      </>
    ),
  } as const;

  router.get("/issues/trends", async (c) => {
    const [categories, regions] = await Promise.all([
      deps.getCategories.execute(),
      deps.getRegions.execute(),
    ]);
    // まとめ生成からの戻り（未選択など）で付く案内・エラーをそのまま出す。
    const flash = c.req.query("flash");
    const queryError = c.req.query("error");
    // 地域を指定しないと検索は英語圏の世界ニュースに寄る。編集者がここで日本などを選べるようにする。
    const regionId = c.req.query("region") ?? "";
    const picked = regions.find((region) => region.id === regionId) ?? null;
    try {
      const discovery = await deps.ai.discoverTrends.execute({
        region: picked === null ? null : { code: picked.code, name: t(picked.name, "en") },
      });
      const items = discovery.trends.map((candidate) => ({
        issueId: crypto.randomUUID(),
        headline: candidate.headline,
        summary: candidate.summary,
        occurredOn: candidate.occurredOn,
        categoryId: candidate.categoryId,
      }));
      return c.html(
        renderPage(
          trendsPage,
          <IssueTrendsPage
            items={items}
            categories={categories}
            regions={regions}
            regionId={regionId}
            causeCount={3}
            futureCount={3}
            flash={flash}
            error={queryError}
          />,
        ),
      );
    } catch (error) {
      return c.html(
        renderPage(
          trendsPage,
          <IssueTrendsPage
            items={[]}
            categories={categories}
            regions={regions}
            regionId={regionId}
            causeCount={3}
            futureCount={3}
            error={formatError(error)}
          />,
        ),
        400,
      );
    }
  });

  router.post("/issues/generate", async (c) => {
    const body = await c.req.parseBody();
    try {
      const command = IssueGenerationInputSchema.parse(body);
      // 「バックグラウンドで生成」ならジョブを積んで即座に返す（ブラウザを待たせない）。
      if (wantsBackground(body)) {
        await deps.enqueueGenerationJob.execute({
          id: crypto.randomUUID(),
          label: command.topic,
          params: { kind: GenerationJobKind.IssueDrafts, commands: [command] },
        });
        return c.redirect(`/jobs?flash=${encodeURIComponent(QUEUED_FLASH)}`);
      }
      const { issue } = await deps.ai.generateIssueDraft.execute(command);
      return c.redirect(`/issues/${issue.id}/edit?tab=causal&flash=AI が下書きを生成しました`);
    } catch (error) {
      const [categories, settings] = await Promise.all([
        deps.getCategories.execute(),
        deps.ai.getAiSettings.execute(),
      ]);
      if (!settings.effective) {
        return c.redirect(`/settings/ai?flash=${NO_MODEL_FLASH}`);
      }
      // ここに落ちるのは単発生成の失敗（下の generate-batch は自前で結果をまとめる）。
      return c.html(
        renderPage(
          generatePage,
          <IssueGeneratePage
            categories={categories}
            countOptions={NODE_COUNT_OPTIONS}
            settings={settings.effective}
            values={{
              id: String(body.id ?? ""),
              categoryId: String(body.categoryId ?? ""),
              topic: String(body.topic ?? ""),
              context: String(body.context ?? ""),
              causeCount: Number(body.causeCount ?? 3),
              futureCount: Number(body.futureCount ?? 3),
            }}
            error={formatError(error)}
          />,
        ),
        400,
      );
    }
  });

  router.post("/issues/generate-batch", async (c) => {
    // 複数のトレンド候補を選んで一括生成する。1 フォームに全候補の hidden 値と選択チェックが入り、
    // ここでは選ばれた候補ぶんだけ検証済みコマンドに直し、直列に処理する。
    const body = await c.req.parseBody({ all: true });
    const selected = asStringArray(body.selected);
    if (selected.length === 0) {
      return c.redirect(
        `/issues/trends?error=${encodeURIComponent("生成する話題を1つ以上選んでください")}`,
      );
    }
    const settings = await deps.ai.getAiSettings.execute();
    if (!settings.effective) {
      return c.redirect(`/settings/ai?flash=${NO_MODEL_FLASH}`);
    }
    try {
      const commands = selected.map((id) =>
        IssueGenerationInputSchema.parse({
          id,
          categoryId: asString(body[`categoryId_${id}`]),
          topic: asString(body[`topic_${id}`]),
          context: asString(body[`context_${id}`]),
          causeCount: asString(body.causeCount),
          futureCount: asString(body.futureCount),
        }),
      );
      // 「バックグラウンドで生成」ならジョブを積んで即座に返す（件数が多いほど効く導線）。
      if (wantsBackground(body)) {
        await deps.enqueueGenerationJob.execute({
          id: crypto.randomUUID(),
          label: labelForTopics(commands.map((command) => command.topic)),
          params: { kind: GenerationJobKind.IssueDrafts, commands },
        });
        return c.redirect(`/jobs?flash=${encodeURIComponent(QUEUED_FLASH)}`);
      }
      const result = await deps.ai.generateIssueDrafts.execute(commands);
      return c.redirect(`/issues?flash=${encodeURIComponent(summarizeIssueDraftBatch(result))}`);
    } catch (error) {
      return c.redirect(`/issues?error=${encodeURIComponent(formatError(error))}`);
    }
  });

  router.post("/issues", async (c) => {
    const body = await c.req.parseBody();
    try {
      const meta = IssueMetaInputSchema.parse(body);
      const issue = await deps.createIssueDraft.execute(meta, String(body.focalNodeId ?? ""));
      return c.redirect(`/issues/${issue.id}/edit?tab=causal&flash=下書きを作成しました`);
    } catch (error) {
      const categories = await deps.getCategories.execute();
      return c.html(
        renderPage(
          {
            title: "イシューを追加",
            nav: "issues",
            crumbs: (
              <>
                <a href="/issues">コンテンツ</a> › <b>追加</b>
              </>
            ),
          },
          <IssueCreatePage
            categories={categories}
            values={{
              id: String(body.id ?? ""),
              focalNodeId: String(body.focalNodeId ?? ""),
              slug: String(body.slug ?? ""),
              categoryId: String(body.categoryId ?? ""),
              titleEn: String(body.titleEn ?? ""),
              titleJa: String(body.titleJa ?? ""),
              leadEn: String(body.leadEn ?? ""),
              leadJa: String(body.leadJa ?? ""),
              status: String(body.status ?? PublishStatus.Draft),
            }}
            error={formatError(error)}
          />,
        ),
        400,
      );
    }
  });

  router.get("/issues/:id/edit", async (c) => {
    const { html, status } = await renderEditor(c.req.param("id"), {
      tab: c.req.query("tab"),
      node: c.req.query("node"),
      flash: c.req.query("flash"),
      error: c.req.query("error"),
      linkQuery: c.req.query("linkQuery"),
    });
    return c.html(html, status);
  });

  router.post("/issues/:id/meta", async (c) => {
    const id = c.req.param("id");
    try {
      const command = IssueMetaInputSchema.parse(await c.req.parseBody());
      await deps.updateIssueMeta.execute(command);
      return c.redirect(`/issues/${id}/edit?tab=meta&flash=メタを保存しました`);
    } catch (error) {
      const { html } = await renderEditor(id, { tab: "meta", error: formatError(error) });
      return c.html(html, 400);
    }
  });

  router.post("/issues/:id/nodes", async (c) => {
    const id = c.req.param("id");
    try {
      const body = await c.req.parseBody();
      const node = { ...CausalNodeInputSchema.parse(body), sources: parseSourceCommands(body) };
      await deps.saveCausalNode.execute(id, node);
      return c.redirect(`/issues/${id}/edit?tab=causal&node=${node.id}&flash=ノードを追加しました`);
    } catch (error) {
      const { html } = await renderEditor(id, { tab: "causal", error: formatError(error) });
      return c.html(html, 400);
    }
  });

  router.post("/issues/:id/link-event", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.parseBody();
    try {
      const { eventId, direction } = LinkExistingEventInputSchema.parse(body);
      await deps.linkExistingEvent.execute(id, eventId, direction);
      return c.redirect(
        `/issues/${id}/edit?tab=causal&node=${eventId}&flash=既存の事象をリンクしました`,
      );
    } catch (error) {
      // 失敗しても検索結果は残す（もう一度別の向きでリンクし直せるように linkQuery を持ち回る）。
      const { html } = await renderEditor(id, {
        tab: "causal",
        linkQuery: asString(body.linkQuery),
        error: formatError(error),
      });
      return c.html(html, 400);
    }
  });

  router.post("/issues/:id/expand", async (c) => {
    const id = c.req.param("id");
    try {
      const { direction, count } = ExpandEventInputSchema.parse(await c.req.parseBody());
      await deps.expandEvent.execute(id, direction, count);
      const label = direction === NodePosition.Cause ? "原因" : "未来";
      return c.redirect(`/issues/${id}/edit?tab=causal&flash=AI が${label}を広げました`);
    } catch (error) {
      const { html } = await renderEditor(id, { tab: "causal", error: formatError(error) });
      return c.html(html, 400);
    }
  });

  router.post("/issues/:id/nodes/:nodeId", async (c) => {
    const id = c.req.param("id");
    const nodeId = c.req.param("nodeId");
    try {
      const body = await c.req.parseBody();
      const node = { ...CausalNodeInputSchema.parse(body), sources: parseSourceCommands(body) };
      await deps.saveCausalNode.execute(id, node);
      return c.redirect(`/issues/${id}/edit?tab=causal&node=${nodeId}&flash=ノードを保存しました`);
    } catch (error) {
      const { html } = await renderEditor(id, {
        tab: "causal",
        node: nodeId,
        error: formatError(error),
      });
      return c.html(html, 400);
    }
  });

  router.post("/issues/:id/nodes/:nodeId/delete", async (c) => {
    const id = c.req.param("id");
    try {
      await deps.deleteCausalNode.execute(id, c.req.param("nodeId"));
      return c.redirect(`/issues/${id}/edit?tab=causal&flash=ノードを削除しました`);
    } catch (error) {
      const { html } = await renderEditor(id, {
        tab: "causal",
        node: c.req.param("nodeId"),
        error: formatError(error),
      });
      return c.html(html, 400);
    }
  });

  router.post("/issues/:id/edges", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.parseBody();
    const from = asString(body.fromNodeId);
    try {
      const edge = CausalEdgeInputSchema.parse(body);
      await deps.saveCausalEdge.execute(id, edge);
      return c.redirect(`/issues/${id}/edit?tab=causal&node=${from}&flash=エッジを追加しました`);
    } catch (error) {
      const { html } = await renderEditor(id, {
        tab: "causal",
        node: from,
        error: formatError(error),
      });
      return c.html(html, 400);
    }
  });

  router.post("/issues/:id/edges/:edgeId/delete", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.parseBody();
    const from = asString(body.fromNodeId);
    try {
      await deps.deleteCausalEdge.execute(id, c.req.param("edgeId"));
      return c.redirect(`/issues/${id}/edit?tab=causal&node=${from}&flash=エッジを外しました`);
    } catch (error) {
      const { html } = await renderEditor(id, { tab: "causal", error: formatError(error) });
      return c.html(html, 400);
    }
  });

  router.post("/issues/:id/hero", async (c) => {
    const id = c.req.param("id");
    try {
      const body = await c.req.parseBody();
      const file = body.image;
      if (!(file instanceof File) || file.size === 0) {
        const { html } = await renderEditor(id, {
          tab: "meta",
          error: "画像ファイルを選んでください。",
        });
        return c.html(html, 400);
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      await deps.setHeroImage.upload(id, { bytes, contentType: file.type });
      return c.redirect(`/issues/${id}/edit?tab=meta&flash=ヒーロー画像を保存しました`);
    } catch (error) {
      const { html } = await renderEditor(id, { tab: "meta", error: formatError(error) });
      return c.html(html, 400);
    }
  });

  // 見出しとリード文から画像を作らせる。押すだけで済むよう入力は取らない（文面は運用で固定）。
  router.post("/issues/:id/hero/generate", async (c) => {
    const id = c.req.param("id");
    try {
      await deps.generateHeroImage.execute(id);
      return c.redirect(
        `/issues/${id}/edit?tab=meta&flash=ヒーロー画像を生成しました（AI生成画像）`,
      );
    } catch (error) {
      const { html } = await renderEditor(id, { tab: "meta", error: formatError(error) });
      return c.html(html, 400);
    }
  });

  // 出所は AI 生成の導線が既定で付けるが、別のツールで作った AI 画像を入稿することもあるので
  // 編集者が後から明示できるようにする（自動で付いたものだけが AI 生成として扱われると困る）。
  router.post("/issues/:id/hero/provenance", async (c) => {
    const id = c.req.param("id");
    try {
      const input = HeroImageProvenanceInputSchema.parse(await c.req.parseBody());
      await deps.setHeroImageProvenance.execute(id, input.provenance);
      return c.redirect(`/issues/${id}/edit?tab=meta&flash=画像の出所を保存しました`);
    } catch (error) {
      const { html } = await renderEditor(id, { tab: "meta", error: formatError(error) });
      return c.html(html, 400);
    }
  });

  router.post("/issues/:id/hero/delete", async (c) => {
    const id = c.req.param("id");
    try {
      await deps.setHeroImage.remove(id);
      return c.redirect(`/issues/${id}/edit?tab=meta&flash=ヒーロー画像を外しました`);
    } catch (error) {
      const { html } = await renderEditor(id, { tab: "meta", error: formatError(error) });
      return c.html(html, 400);
    }
  });

  router.post("/issues/:id/publish", async (c) => {
    const id = c.req.param("id");
    try {
      await deps.publishIssues.execute(id);
      return c.redirect(`/issues?flash=配信キャッシュへ publish しました: ${id}`);
    } catch (error) {
      // publish の失敗理由（wrangler の stderr = SQL エラー等）は改行の後ろに入る。1 行目だけ拾うと
      // 「Command failed」しか出ず原因が分からないので、改行を畳んで全文を渡す。
      const reason = formatError(error).replace(/\s+/g, " ").trim();
      return c.redirect(`/issues?flash=publish に失敗しました: ${reason}`);
    }
  });

  router.post("/issues/:id/opinion-maps/generate", async (c) => {
    // 対象トピックは URL の issue（＝編集中）。巨大なトピック選択は無い。
    const id = c.req.param("id");
    const body = await c.req.parseBody();
    try {
      const command = OpinionMapGenerationInputSchema.parse({
        id: asString(body.id) || crypto.randomUUID(),
        topicId: id,
        context: asString(body.context),
      });
      // 「バックグラウンドで生成」ならジョブを積んで即座に返す（web リサーチは特に時間がかかる）。
      if (wantsBackground(body)) {
        const issue = await deps.getIssue.execute(id);
        await deps.enqueueGenerationJob.execute({
          id: crypto.randomUUID(),
          label: issue ? t(issue.title, "ja") : id,
          params: { kind: GenerationJobKind.OpinionMap, command },
        });
        return c.redirect(`/jobs?flash=${encodeURIComponent(QUEUED_FLASH)}`);
      }
      const { diagnostics: d } = await deps.opinion.generate.execute(command);
      // 立場の採否内訳を画面に出す（なぜ空/少ないかを編集者が判断できるように）。捏造はしない。
      const parts = [`AI 提案 ${d.proposed} 件 → 採用 ${d.matched} 件`];
      if (d.unmatchedOutlets.length > 0) {
        const names = d.unmatchedOutlets.slice(0, 5).join("・");
        const more = d.unmatchedOutlets.length > 5 ? " ほか" : "";
        parts.push(`未登録媒体 ${d.unmatchedOutlets.length} 件(${names}${more})`);
      }
      if (d.droppedNoUrl > 0) parts.push(`出典URL無し ${d.droppedNoUrl} 件`);
      if (d.droppedBrokenUrl > 0) parts.push(`リンク切れ ${d.droppedBrokenUrl} 件`);
      if (d.droppedDuplicate > 0) parts.push(`媒体重複 ${d.droppedDuplicate} 件`);
      const flash = `意見マップを生成しました（${parts.join(" / ")}）`;
      return c.redirect(`/issues/${id}/edit?tab=opinion&flash=${encodeURIComponent(flash)}`);
    } catch (error) {
      const { html } = await renderEditor(id, { tab: "opinion", error: formatError(error) });
      return c.html(html, 400);
    }
  });

  router.post("/issues/:id/opinion-maps/:opinionId/publish", async (c) => {
    const id = c.req.param("id");
    const opinionId = c.req.param("opinionId");
    try {
      await deps.opinion.publish.execute(opinionId);
      return c.redirect(
        `/issues/${id}/edit?tab=opinion&flash=${encodeURIComponent("意見マップを配信しました")}`,
      );
    } catch (error) {
      const reason = formatError(error).replace(/\s+/g, " ").trim();
      return c.redirect(
        `/issues/${id}/edit?tab=opinion&error=${encodeURIComponent(`配信に失敗しました: ${reason}`)}`,
      );
    }
  });

  router.post("/issues/:id/opinion-maps/:opinionId/delete", async (c) => {
    const id = c.req.param("id");
    try {
      await deps.opinion.remove.execute(c.req.param("opinionId"));
      return c.redirect(
        `/issues/${id}/edit?tab=opinion&flash=${encodeURIComponent("意見マップを削除しました")}`,
      );
    } catch (error) {
      const { html } = await renderEditor(id, { tab: "opinion", error: formatError(error) });
      return c.html(html, 400);
    }
  });

  /**
   * 意見マップ詳細/編集画面を描く（GET と POST 差し戻しで共用）。
   * @param issueId - 親イシュー ID。
   * @param opinionId - 意見マップ ID。
   * @param query - `flash` / `error`。
   * @returns 描画済み HTML と HTTP ステータス。
   */
  const renderOpinionDetail = async (
    issueId: string,
    opinionId: string,
    query: { flash?: string; error?: string },
  ): Promise<{ html: string; status: 200 | 404 }> => {
    const [issue, opinionMap, outlets, delivery] = await Promise.all([
      deps.getIssue.execute(issueId),
      deps.opinion.getOne.execute(opinionId),
      deps.opinion.getOutlets.execute(),
      deps.opinion.getDeliveryStatus.execute(opinionId),
    ]);
    if (!issue || !opinionMap) {
      return renderEditor(issueId, {
        tab: "opinion",
        error: `意見マップが見つかりません: ${opinionId}`,
      });
    }
    const html = renderPage(
      {
        title: `意見マップ · ${t(issue.title, "ja")}`,
        nav: "issues",
        crumbs: (
          <>
            <a href="/issues">コンテンツ</a> ›{" "}
            <a href={`/issues/${issue.id}/edit?tab=opinion`}>{issue.slug.value}</a> ›{" "}
            <b>意見マップ</b>
          </>
        ),
      },
      <OpinionMapDetailPage
        issue={issue}
        opinionMap={opinionMap}
        outlets={outlets}
        delivery={delivery}
        flash={query.flash}
        error={query.error}
      />,
    );
    return { html, status: 200 };
  };

  router.get("/issues/:id/opinion-maps/:opinionId", async (c) => {
    const { html, status } = await renderOpinionDetail(
      c.req.param("id"),
      c.req.param("opinionId"),
      { flash: c.req.query("flash"), error: c.req.query("error") },
    );
    return c.html(html, status);
  });

  router.post("/issues/:id/opinion-maps/:opinionId", async (c) => {
    const id = c.req.param("id");
    const opinionId = c.req.param("opinionId");
    const body = await c.req.parseBody();
    try {
      // URL の opinionId を正とする（フォーム改ざん対策）。
      const command = { ...parseOpinionMapEdit(body), id: opinionId };
      await deps.opinion.update.execute(command);
      return c.redirect(
        `/issues/${id}/opinion-maps/${opinionId}?flash=${encodeURIComponent("保存しました")}`,
      );
    } catch (error) {
      const { html, status } = await renderOpinionDetail(id, opinionId, {
        error: formatError(error),
      });
      return c.html(html, status === 404 ? 404 : 400);
    }
  });

  router.post("/issues/:id/go-live", async (c) => {
    const id = c.req.param("id");
    try {
      // 公開時刻は interface 層で採る（ユースケースは決定的に保つ）。既に付いていれば据え置く。
      await deps.publishIssueNow.execute(id, deps.clock.nowIso());
      return c.redirect("/issues?flash=公開しました（配信キャッシュへ反映済み）");
    } catch (error) {
      const reason = formatError(error).replace(/\s+/g, " ").trim();
      return c.redirect(`/issues?error=${encodeURIComponent(`公開に失敗しました: ${reason}`)}`);
    }
  });

  router.get("/issues/:id/delete", async (c) => {
    const id = c.req.param("id");
    const issue = await deps.getIssue.execute(id);
    if (!issue) return c.notFound();
    const opinionMaps =
      issue.focalEventId === null
        ? []
        : await deps.opinion.getOpinionMaps.execute(issue.focalEventId);
    return c.html(
      renderPage(
        { title: "記事を削除する", nav: "issues", crumbs: <b>記事を削除する</b> },
        <IssueDeletePage
          target={{
            id: issue.id,
            title: t(issue.title, "ja"),
            slug: issue.slug.value,
            status: issue.status,
            nodeCount: issue.causalMap.nodes.length,
            opinionMapCount: opinionMaps.length,
          }}
        />,
      ),
    );
  });

  router.post("/issues/:id/delete", async (c) => {
    const id = c.req.param("id");
    try {
      await deps.deleteIssue.execute(id);
      return c.redirect("/issues?flash=記事を削除しました（配信からも取り下げ済み）");
    } catch (error) {
      const reason = formatError(error).replace(/\s+/g, " ").trim();
      return c.redirect(`/issues?error=${encodeURIComponent(`削除に失敗しました: ${reason}`)}`);
    }
  });

  router.post("/issues/:id/unpublish", async (c) => {
    const id = c.req.param("id");
    try {
      await deps.unpublishIssue.execute(id);
      return c.redirect("/issues?flash=下書きに戻しました（配信から取り下げ済み）");
    } catch (error) {
      const reason = formatError(error).replace(/\s+/g, " ").trim();
      return c.redirect(`/issues?error=${encodeURIComponent(`取り下げに失敗しました: ${reason}`)}`);
    }
  });

  router.post("/issues/publish-all", async (c) => {
    // 配信キャッシュは再生成可能なので、投影の形を変えたときは全件を作り直す。
    // 1 件の失敗で止めず、成功件数と失敗理由をまとめて出す。
    const result = await deps.republishIssues.execute();
    const failed = result.failed
      .map((f) => `${f.issueId}: ${f.reason}`)
      .join(" / ")
      .replace(/\s+/g, " ")
      .trim();
    const message =
      result.failed.length === 0
        ? `${result.published.length} 件を再 publish しました`
        : `${result.published.length} 件成功 / ${result.failed.length} 件失敗: ${failed}`;
    return c.redirect(`/issues?flash=${message}`);
  });

  return router;
}
