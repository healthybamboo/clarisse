import type { APIRoute } from "astro";
import { renderRobotsTxt } from "../server/loaders/sitemap";

export const prerender = false;

/**
 * GET /robots.txt — クロールを許し、サイトマップの場所を教える。
 *
 * `site`（astro.config の `site`）から origin を取るので、環境ごとにホスト名が変わっても
 * サイトマップの URL が食い違わない。
 */
export const GET: APIRoute = ({ site }) => {
  return new Response(renderRobotsTxt(site?.origin ?? "https://clarisse.news"), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
};
