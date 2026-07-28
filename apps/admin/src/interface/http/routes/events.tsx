import { NodePosition } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { Hono } from "hono";
import type { GetAiSettings } from "../../../application/usecases/aiSettings/getAiSettings.ts";
import type { GetCategories } from "../../../application/usecases/category/getCategories.ts";
import type { DeleteEventLink } from "../../../application/usecases/event/deleteEventLink.ts";
import type { DeleteEventNode } from "../../../application/usecases/event/deleteEventNode.ts";
import type { ExpandEventMap } from "../../../application/usecases/event/expandEventMap.ts";
import type { ExtractIssueFromEvent } from "../../../application/usecases/event/extractIssueFromEvent.ts";
import type { GetEventMap } from "../../../application/usecases/event/getEventMap.ts";
import type { GetIssuesFocusedOnEvent } from "../../../application/usecases/event/getIssuesFocusedOnEvent.ts";
import type { LinkEventToFocal } from "../../../application/usecases/event/linkEventToFocal.ts";
import type { SaveEventLink } from "../../../application/usecases/event/saveEventLink.ts";
import type { SaveEventNode } from "../../../application/usecases/event/saveEventNode.ts";
import type { SearchEvents } from "../../../application/usecases/issue/searchEvents.ts";
import { formatError } from "../errorMessage.ts";
import { ExtractIssueInputSchema } from "../schemas/eventEditorInput.schema.ts";
import {
  CausalEdgeInputSchema,
  CausalNodeInputSchema,
  ExpandEventInputSchema,
  LinkExistingEventInputSchema,
  parseSourceCommands,
} from "../schemas/issueEditorInput.schema.ts";
import { EventEditorPage } from "../views/EventEditorPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * 事象中心エディタのルート束が要求するユースケース。
 * @property getEventMap 焦点事象と近傍の地図の取得（画面描画）。
 * @property saveEventNode ノード（＝共有事象）の upsert。
 * @property deleteEventNode ノードをこの地図から外す（事象自体は消さない）。
 * @property saveEventLink エッジ（＝因果リンク）の upsert。
 * @property deleteEventLink エッジの削除。
 * @property linkEventToFocal 既存事象を焦点へ原因/未来としてリンク（イシュー編集と共有）。
 * @property expandEventMap 焦点事象を起点に AI で原因/未来を広げる。
 * @property extractIssue 事象を焦点にした下書きイシューを起こす（＝抜き出し）。
 * @property getIssuesFocusedOnEvent この事象を既に焦点にしているイシューの取得。
 * @property searchEvents 既存事象の検索（リンク候補の提示。イシュー編集と共有）。
 * @property getCategories 抜き出し時のカテゴリ選択肢。
 * @property getAiSettings AI が使えるかの判定（リクエストごとに解決する）。
 */
export interface EventRouteDeps {
  getEventMap: GetEventMap;
  saveEventNode: SaveEventNode;
  deleteEventNode: DeleteEventNode;
  saveEventLink: SaveEventLink;
  deleteEventLink: DeleteEventLink;
  linkEventToFocal: LinkEventToFocal;
  expandEventMap: ExpandEventMap;
  extractIssue: ExtractIssueFromEvent;
  getIssuesFocusedOnEvent: GetIssuesFocusedOnEvent;
  searchEvents: SearchEvents;
  getCategories: GetCategories;
  getAiSettings: GetAiSettings;
}

/**
 * フォーム値（`string | File`）を文字列として読む。
 * @param value - `parseBody()` の値。
 * @returns 文字列。未指定・ファイルなら空文字。
 */
function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * 事象中心エディタのルータを組み立てる（薄く: parse → ユースケース 1 つ → React 描画）。
 *
 * 事象・因果リンクはイシューから独立した共有グラフなので、ここでの編集は**イシューを作らずに**
 * グラフそのものを育てる（設計: design/EVENT_GRAPH.md）。フォームの形はイシューエディタと同じで、
 * 宛先が `/events/<id>` になるだけ（ビュー・zod スキーマを流用している）。
 * @param deps - 注入されるユースケース（{@link EventRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function eventsRoutes(deps: EventRouteDeps): Hono {
  const router = new Hono();

  /**
   * 事象中心の編集画面を描く（POST 後の差し戻しでも使う）。
   * @param eventId - 中心に据える事象の ID。
   * @param query - `node` / `flash` / `error` / `linkQuery` のクエリ。
   * @returns 描画済み HTML。事象が無ければ `null`（呼び出し側が一覧へ差し戻す）。
   */
  const renderEditor = async (
    eventId: string,
    query: { node?: string; flash?: string; error?: string; linkQuery?: string },
  ): Promise<string | null> => {
    const view = await deps.getEventMap.execute(eventId);
    if (!view) return null;
    const [categories, settings, focusedIssues] = await Promise.all([
      deps.getCategories.execute(),
      deps.getAiSettings.execute(),
      deps.getIssuesFocusedOnEvent.execute(eventId),
    ]);
    // 「既存事象を検索してリンク」は linkQuery があるときだけ検索する（既にこの地図にある事象は除く）。
    const linkResults =
      query.linkQuery !== undefined
        ? (await deps.searchEvents.execute(query.linkQuery)).filter(
            (event) => !view.map.nodes.some((node) => node.id === event.id),
          )
        : undefined;
    return renderPage(
      {
        title: t(view.focal.title, "ja") || view.focal.slug.value,
        nav: "issues",
        crumbs: (
          <>
            <a href="/issues">コンテンツ</a> › 事象 › <b>{view.focal.slug.value}</b>
          </>
        ),
      },
      <EventEditorPage
        focal={view.focal}
        graph={view.map}
        categories={categories}
        focusedIssues={focusedIssues}
        newIssueId={crypto.randomUUID()}
        selectedNodeId={query.node}
        newNodeIds={{ cause: crypto.randomUUID(), future: crypto.randomUUID() }}
        newEdgeId={crypto.randomUUID()}
        aiEnabled={settings.effective !== null}
        linkQuery={query.linkQuery}
        linkResults={linkResults}
        flash={query.flash}
        error={query.error}
      />,
    );
  };

  router.get("/events/:id/edit", async (c) => {
    const id = c.req.param("id");
    const html = await renderEditor(id, {
      node: c.req.query("node"),
      flash: c.req.query("flash"),
      error: c.req.query("error"),
      linkQuery: c.req.query("linkQuery"),
    });
    if (html === null) {
      return c.redirect(`/issues?error=${encodeURIComponent(`事象が見つかりません: ${id}`)}`);
    }
    return c.html(html);
  });

  router.post("/events/:id/nodes", async (c) => {
    const id = c.req.param("id");
    try {
      const body = await c.req.parseBody();
      const node = { ...CausalNodeInputSchema.parse(body), sources: parseSourceCommands(body) };
      await deps.saveEventNode.execute(id, node);
      return c.redirect(`/events/${id}/edit?node=${node.id}&flash=ノードを追加しました`);
    } catch (error) {
      const html = await renderEditor(id, { error: formatError(error) });
      return html === null ? c.redirect("/issues") : c.html(html, 400);
    }
  });

  router.post("/events/:id/nodes/:nodeId", async (c) => {
    const id = c.req.param("id");
    const nodeId = c.req.param("nodeId");
    try {
      const body = await c.req.parseBody();
      const node = { ...CausalNodeInputSchema.parse(body), sources: parseSourceCommands(body) };
      await deps.saveEventNode.execute(id, node);
      return c.redirect(`/events/${id}/edit?node=${nodeId}&flash=ノードを保存しました`);
    } catch (error) {
      const html = await renderEditor(id, { node: nodeId, error: formatError(error) });
      return html === null ? c.redirect("/issues") : c.html(html, 400);
    }
  });

  router.post("/events/:id/nodes/:nodeId/delete", async (c) => {
    const id = c.req.param("id");
    try {
      await deps.deleteEventNode.execute(id, c.req.param("nodeId"));
      return c.redirect(`/events/${id}/edit?flash=この地図から外しました`);
    } catch (error) {
      const html = await renderEditor(id, {
        node: c.req.param("nodeId"),
        error: formatError(error),
      });
      return html === null ? c.redirect("/issues") : c.html(html, 400);
    }
  });

  router.post("/events/:id/edges", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.parseBody();
    const from = asString(body.fromNodeId);
    try {
      await deps.saveEventLink.execute(id, CausalEdgeInputSchema.parse(body));
      return c.redirect(`/events/${id}/edit?node=${from}&flash=エッジを追加しました`);
    } catch (error) {
      const html = await renderEditor(id, { node: from, error: formatError(error) });
      return html === null ? c.redirect("/issues") : c.html(html, 400);
    }
  });

  router.post("/events/:id/edges/:edgeId/delete", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.parseBody();
    const from = asString(body.fromNodeId);
    try {
      await deps.deleteEventLink.execute(id, c.req.param("edgeId"));
      return c.redirect(`/events/${id}/edit?node=${from}&flash=エッジを外しました`);
    } catch (error) {
      const html = await renderEditor(id, { node: from, error: formatError(error) });
      return html === null ? c.redirect("/issues") : c.html(html, 400);
    }
  });

  router.post("/events/:id/link-event", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.parseBody();
    try {
      const { eventId, direction } = LinkExistingEventInputSchema.parse(body);
      await deps.linkEventToFocal.execute(id, eventId, direction);
      return c.redirect(`/events/${id}/edit?node=${eventId}&flash=既存の事象をリンクしました`);
    } catch (error) {
      // 失敗しても検索結果は残す（もう一度別の向きでリンクし直せるように linkQuery を持ち回る）。
      const html = await renderEditor(id, {
        linkQuery: asString(body.linkQuery),
        error: formatError(error),
      });
      return html === null ? c.redirect("/issues") : c.html(html, 400);
    }
  });

  router.post("/events/:id/expand", async (c) => {
    const id = c.req.param("id");
    try {
      const { direction, count } = ExpandEventInputSchema.parse(await c.req.parseBody());
      await deps.expandEventMap.execute(id, direction, count);
      const label = direction === NodePosition.Cause ? "原因" : "未来";
      return c.redirect(`/events/${id}/edit?flash=AI が${label}を広げました`);
    } catch (error) {
      const html = await renderEditor(id, { error: formatError(error) });
      return html === null ? c.redirect("/issues") : c.html(html, 400);
    }
  });

  router.post("/events/:id/extract-issue", async (c) => {
    const id = c.req.param("id");
    try {
      const input = ExtractIssueInputSchema.parse(await c.req.parseBody());
      const issue = await deps.extractIssue.execute({ ...input, eventId: id });
      return c.redirect(
        `/issues/${issue.id}/edit?tab=meta&flash=${encodeURIComponent(
          "この事象から下書きイシューを作りました（元の地図とは繋がったままです）",
        )}`,
      );
    } catch (error) {
      const html = await renderEditor(id, { error: formatError(error) });
      return html === null ? c.redirect("/issues") : c.html(html, 400);
    }
  });

  return router;
}
