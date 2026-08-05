// 因果マップの接続線（レール）を SVG のパスとして描く。
//
// 矩形（CSS の疑似要素）を上下に継ぎ足すと、区間の継ぎ目が端数座標で二重に合成されたり
// 1px 欠けたりして「線がガタつく」。レールは **1 本のパス** として描けばそもそも継ぎ目が無い。
// レイアウト（カードの座標）はブラウザにしか分からないので、描画時に実測して d 属性を組み立てる。

import {
  BRANCH_Y,
  branchPath,
  branchWidth,
  focalPath,
  NESTED_OPACITY,
  NESTED_TRUNK_WIDTH,
  type Point,
  RAIL_GAP,
  ROOT_TRUNK_WIDTH,
  trunkPath,
} from "./railGeometry";

/** 描いたパスの仕様。 */
interface RailPath {
  /** SVG の `d`。 */
  d: string;
  /** 線の太さ（px）。 */
  width: number;
  /** 不透明度（0–1）。 */
  opacity: number;
  /** 線の色。省略時はレール共通のグラデーション。 */
  stroke?: string;
}

/**
 * 要素の矩形をマップ左上基準の座標へ直す。
 * @param origin - マップの矩形。
 * @param element - 対象要素。
 * @returns マップ基準の `left` / `top` / `bottom`（px）。
 */
function relativeRect(origin: DOMRect, element: Element) {
  const rect = element.getBoundingClientRect();
  return {
    left: rect.left - origin.left,
    top: rect.top - origin.top,
    bottom: rect.bottom - origin.top,
  };
}

/**
 * リストの直下にあるノード（li）を返す。
 * @param list - `ul` 要素。
 * @returns 直下の `li` の配列。
 */
function itemsOf(list: Element): HTMLElement[] {
  return Array.from(list.children).filter((el): el is HTMLElement =>
    el.matches("li[data-rail-node]"),
  );
}

/**
 * ノードのカード（枝の接続先）を返す。
 * @param item - `li` 要素。
 * @returns カード要素。見つからなければ `null`。
 */
function cardOf(item: HTMLElement): HTMLElement | null {
  return item.querySelector<HTMLElement>(":scope > [data-rail-card]");
}

/**
 * 1 つの因果マップのレールを描き直す。
 * @param map - `data-causal-map` を持つマップのルート要素。
 */
function drawMap(map: HTMLElement): void {
  const svg = map.querySelector<SVGSVGElement>("[data-rails-svg]");
  const group = svg?.querySelector<SVGGElement>("[data-rail-paths]");
  const gradient = svg?.querySelector<SVGLinearGradientElement>("[data-rail-gradient]");
  const focal = map.querySelector<HTMLElement>("[data-rail-focal]");
  if (!svg || !group || !gradient || !focal) return;

  const origin = map.getBoundingClientRect();
  svg.setAttribute("viewBox", `0 0 ${origin.width} ${origin.height}`);

  // 色は「焦点ノードの高さで原因色 → 未来色へ渡す」1 つのグラデーションに任せる。
  // userSpaceOnUse なので、焦点より上は原因色・下は未来色で確定し、レール全体で色が揃う。
  const focalRect = relativeRect(origin, focal);
  gradient.setAttribute("y1", String(focalRect.top));
  gradient.setAttribute("y2", String(focalRect.bottom));
  if (gradient.id === "") gradient.id = `causal-rail-${Math.random().toString(36).slice(2, 9)}`;

  const paths: RailPath[] = [];
  const focalMiddle = (focalRect.top + focalRect.bottom) / 2;

  // ── 1 階層目: 原因 → 焦点 → 未来 を貫く 1 本の幹と、各ノードへの枝 ──
  const causeItems = itemsOf(
    map.querySelector('[data-rail-roots="cause"]') ?? document.createElement("ul"),
  );
  const futureItems = itemsOf(
    map.querySelector('[data-rail-roots="future"]') ?? document.createElement("ul"),
  );
  const rootItems = [...causeItems, ...futureItems];
  const firstRootCard = rootItems.length > 0 ? cardOf(rootItems[0]) : null;

  if (firstRootCard !== null) {
    const trunkX = relativeRect(origin, firstRootCard).left - RAIL_GAP;
    const anchorOf = (item: HTMLElement): Point | null => {
      const card = cardOf(item);
      if (card === null) return null;
      const rect = relativeRect(origin, card);
      return { x: rect.left, y: rect.top + BRANCH_Y };
    };
    const firstCause = causeItems.length > 0 ? anchorOf(causeItems[0]) : null;
    const lastFuture =
      futureItems.length > 0 ? anchorOf(futureItems[futureItems.length - 1]) : null;

    paths.push({
      d: trunkPath(trunkX, firstCause?.y ?? focalMiddle, lastFuture?.y ?? focalMiddle),
      width: ROOT_TRUNK_WIDTH,
      opacity: 1,
    });

    for (const item of rootItems) {
      const anchor = anchorOf(item);
      if (anchor === null) continue;
      // 先頭の原因ノードは幹の始点なので、枝は幹の下側から立ち上げる。
      const fromAbove = item !== causeItems[0];
      paths.push({
        d: branchPath(trunkX, anchor, fromAbove),
        width: branchWidth(Number(item.dataset.confidence ?? "50"), ROOT_TRUNK_WIDTH),
        opacity: 1,
      });
    }

    // 焦点ノードも幹へつなぐ。ここが分岐点になり、幹は上（原因）と下（未来）へ二股に伸びる。
    // 分岐点はちょうど原因色と未来色の境目で中間色になるため、色はブランドのアクセントで固定する。
    paths.push({
      d: focalPath(trunkX, { x: relativeRect(origin, focal).left, y: focalMiddle }),
      width: ROOT_TRUNK_WIDTH - 1,
      opacity: 1,
      stroke: "var(--ember)",
    });
  }

  // ── 入れ子: 親カードの下端から末尾の子の枝までを 1 本の幹で結ぶ ──
  for (const list of map.querySelectorAll<HTMLElement>("[data-rail-children]")) {
    // 畳まれた `<details>` の中にあるリストは描かない。閉じていると矩形が 0 になり、
    // そのまま座標にすると原点付近へ線が伸びて画面を横切る。
    if (list.getClientRects().length === 0) continue;
    const items = itemsOf(list);
    const firstCard = items.length > 0 ? cardOf(items[0]) : null;
    if (firstCard === null) continue;
    const trunkX = relativeRect(origin, firstCard).left - RAIL_GAP;
    // 幹の始点は開閉つまみ（`<details>`）の上端に取り、親カードから子へ線を途切れさせない。
    // つまみは幹より右にあるので、線はその左脇を通って子ツリーへ降りる。
    const branch = list.closest<HTMLElement>("[data-rail-branch]");
    const listTop = relativeRect(origin, branch ?? list).top;
    const anchors = items
      .map((item) => {
        const card = cardOf(item);
        if (card === null) return null;
        const rect = relativeRect(origin, card);
        return { item, point: { x: rect.left, y: rect.top + BRANCH_Y } };
      })
      .filter((entry): entry is { item: HTMLElement; point: Point } => entry !== null);
    if (anchors.length === 0) continue;

    paths.push({
      d: trunkPath(trunkX, listTop, anchors[anchors.length - 1].point.y),
      width: NESTED_TRUNK_WIDTH,
      opacity: NESTED_OPACITY,
    });
    for (const { item, point } of anchors) {
      paths.push({
        d: branchPath(trunkX, point, true),
        width: branchWidth(Number(item.dataset.confidence ?? "50"), NESTED_TRUNK_WIDTH),
        opacity: NESTED_OPACITY,
      });
    }
  }

  render(group, paths, `url(#${gradient.id})`);
}

/**
 * パス要素を `d` の配列に合わせて作り替える。
 * @param group - パスを入れる `g` 要素。
 * @param paths - 描くパスの仕様。
 * @param stroke - 線の色（グラデーション参照）。
 */
function render(group: SVGGElement, paths: readonly RailPath[], stroke: string): void {
  while (group.childNodes.length > paths.length) {
    group.lastChild?.remove();
  }
  while (group.childNodes.length < paths.length) {
    // `append` は @cloudflare/workers-types 側の同名シグネチャと衝突して型が解決できない。
    // `appendChild` は Node にしか無いので曖昧さが出ない（挙動は同じ）。
    group.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "path"));
  }
  paths.forEach((spec, index) => {
    const path = group.childNodes[index] as SVGPathElement;
    path.setAttribute("d", spec.d);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", spec.stroke ?? stroke);
    path.setAttribute("stroke-width", String(spec.width));
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("opacity", String(spec.opacity));
  });
}

/**
 * ページ内の因果マップにレール描画を取り付ける。
 *
 * 初回描画に加えて、レイアウトが変わったとき（リサイズ・折り返し・Web フォント適用後）に
 * 描き直す。JS が無い環境では CSS のフォールバック線が出るので、ここでは何もしない。
 */
export function mountCausalRails(): void {
  const maps = Array.from(document.querySelectorAll<HTMLElement>("[data-causal-map]"));
  if (maps.length === 0) return;

  for (const map of maps) {
    map.dataset.rails = "svg";
    drawMap(map);
    const observer = new ResizeObserver(() => {
      drawMap(map);
    });
    observer.observe(map);
    // 枝の開閉でノードの位置が変わる。`toggle` は伝播しないのでキャプチャで受ける。
    // ResizeObserver も追随するが、高さが変わらない開閉（横に収まる場合）を取りこぼすため両方張る。
    map.addEventListener(
      "toggle",
      () => {
        drawMap(map);
      },
      true,
    );
  }
  document.fonts?.ready.then(() => {
    for (const map of maps) drawMap(map);
  });
}
