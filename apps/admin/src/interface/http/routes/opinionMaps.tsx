import { Hono } from "hono";
import type { OpinionMapDraftGeneratorRegistry } from "../../../application/ports/opinionMapDraftGeneratorRegistry.ts";
import type { GetIssues } from "../../../application/usecases/issue/getIssues.ts";
import type { GenerateOpinionMapDraft } from "../../../application/usecases/opinionMap/generateOpinionMapDraft.ts";
import type { GetOpinionMaps } from "../../../application/usecases/opinionMap/getOpinionMaps.ts";
import type { PublishOpinionMap } from "../../../application/usecases/opinionMap/publishOpinionMap.ts";
import type { GetRegions } from "../../../application/usecases/region/getRegions.ts";
import { formatError } from "../errorMessage.ts";
import { OpinionMapGenerationInputSchema } from "../schemas/opinionMapGenerationInput.schema.ts";
import { OpinionMapGeneratePage } from "../views/OpinionMapGeneratePage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * 意見マップ オーサリングのルート束が要求するユースケース。
 * @property getTopics トピック（Issue）一覧の取得（生成フォームの選択肢）。
 * @property getRegions 配信地域一覧の取得（生成フォームの選択肢）。
 * @property getOpinionMaps トピックに紐づく意見マップ一覧の取得（配信操作の対象）。
 * @property generate 論点から意見マップの下書きを生成するユースケース。
 * @property publish 意見マップを D1 へ配信するユースケース。
 * @property registry 意見マップ生成器（Anthropic 専用）。AI 生成が使えるかの判定に使う。
 */
export interface OpinionMapRouteDeps {
  getTopics: GetIssues;
  getRegions: GetRegions;
  getOpinionMaps: GetOpinionMaps;
  generate: GenerateOpinionMapDraft;
  publish: PublishOpinionMap;
  registry: OpinionMapDraftGeneratorRegistry;
}

/** 生成画面の外枠（パンくず・現在地）。 */
const PAGE = {
  title: "AI で意見マップを作る",
  nav: "issues",
  crumbs: (
    <>
      <a href="/issues">コンテンツ</a> › <b>意見マップ</b>
    </>
  ),
} as const;

/**
 * 意見マップのオーサリング UI ルータを組み立てる（薄く: parse → ユースケース 1 つ → React 描画）。
 * @param deps - 注入されるユースケース（{@link OpinionMapRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function opinionMapsRoutes(deps: OpinionMapRouteDeps): Hono {
  const router = new Hono();

  /**
   * 生成画面を描く（POST 後の差し戻しでも使う）。
   * @param query - `topicId` / `flash` / `error` のクエリ。
   * @returns 描画済み HTML。
   */
  const renderGenerate = async (query: {
    topicId?: string;
    flash?: string;
    error?: string;
  }): Promise<string> => {
    const [topics, regions, aiGenerator] = await Promise.all([
      deps.getTopics.execute(),
      deps.getRegions.execute(),
      deps.registry.find(),
    ]);
    const topicId = query.topicId ?? topics[0]?.id ?? "";
    // 意見マップは事象に紐づくので、選択中トピックの焦点事象で一覧する（design/EVENT_GRAPH.md）。
    const focalEventId = topics.find((topic) => topic.id === topicId)?.focalEventId ?? null;
    const opinionMaps = focalEventId ? await deps.getOpinionMaps.execute(focalEventId) : [];
    return renderPage(
      PAGE,
      <OpinionMapGeneratePage
        values={{
          id: crypto.randomUUID(),
          topicId,
          regionId: regions[0]?.id ?? "",
          question: "",
          context: "",
        }}
        topics={topics}
        regions={regions}
        opinionMaps={opinionMaps}
        aiEnabled={aiGenerator !== null}
        flash={query.flash}
        error={query.error}
      />,
    );
  };

  router.get("/opinion-maps/generate", async (c) => {
    return c.html(
      await renderGenerate({ topicId: c.req.query("topicId"), flash: c.req.query("flash") }),
    );
  });

  router.post("/opinion-maps/generate", async (c) => {
    let topicId = "";
    try {
      const command = OpinionMapGenerationInputSchema.parse(await c.req.parseBody());
      topicId = command.topicId;
      const map = await deps.generate.execute(command);
      return c.redirect(
        `/opinion-maps/generate?topicId=${topicId}&flash=${encodeURIComponent(
          `意見マップを生成しました（立場 ${map.stances.length} 件）`,
        )}`,
      );
    } catch (error) {
      return c.html(await renderGenerate({ topicId, error: formatError(error) }), 400);
    }
  });

  router.post("/opinion-maps/:id/publish", async (c) => {
    const id = c.req.param("id");
    try {
      const map = await deps.publish.execute(id);
      const topics = await deps.getTopics.execute();
      const backTopicId = topics.find((topic) => topic.focalEventId === map.eventId)?.id ?? "";
      return c.redirect(
        `/opinion-maps/generate?topicId=${backTopicId}&flash=${encodeURIComponent("配信しました")}`,
      );
    } catch (error) {
      return c.html(await renderGenerate({ error: formatError(error) }), 400);
    }
  });

  return router;
}
