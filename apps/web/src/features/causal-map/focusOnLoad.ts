// 因果マップを開いたとき、中心の事象が見える位置から読み始められるようにする。
//
// マップは「原因（上）→ 中心 → 未来（下）」の順に積むので、素直に描くとページ先頭＝一番奥の原因になり、
// 「何の記事なのか」が画面の外から始まってしまう。読者の入口は中心なので、そこへ寄せてから見せる。
//
// ただし**読者の意図を上書きしない**。戻る/進むで復元された位置、アンカー（`#…`）での着地、
// すでに読者がスクロールした後は何もしない。

/**
 * 読み込み時に中心へ寄せてよいかを判定する。
 *
 * DOM に触れずに判定できるよう、必要な状態だけを引数で受ける（純粋関数）。
 * @param state.hash - `location.hash`。アンカー指定があれば読者の着地点を優先する。
 * @param state.scrollY - いまのスクロール位置（px）。0 以外なら復元済み or 読者が動かした後。
 * @param state.navigationType - Navigation Timing の遷移種別（`navigate` / `back_forward` / `reload` など）。
 * @returns 中心へ寄せてよければ `true`。
 */
export function shouldFocusOnLoad(state: {
  hash: string;
  scrollY: number;
  navigationType: string;
}): boolean {
  if (state.hash !== "") return false;
  if (state.scrollY !== 0) return false;
  // 戻る/進むはブラウザが元の位置を復元する（復元が非同期で後から来ることもある）ので触らない。
  if (state.navigationType === "back_forward") return false;
  return true;
}

/**
 * ページ内の因果マップの中心ノードを画面中央へ寄せる。
 *
 * 条件を満たさないとき（アンカー着地・位置復元・読者が既にスクロール済み）は何もしない。
 * アニメーションはしない（「開いたらそこだった」と見せる。動くと酔うため）。
 *
 * 寄せは 1 回では決まらない。Web フォントの適用とヒーロー画像の読み込みで中心より上の高さが
 * 変わり、先に合わせた位置がずれるため、レイアウトが確定する節目で合わせ直す。ただし**読者が
 * 自分でスクロールした後は二度と触らない**（勝手に位置が飛ぶのが一番いやなので）。
 */
export function focusCausalCenterOnLoad(): void {
  const focal = document.querySelector<HTMLElement>("[data-rail-focal]");
  if (focal === null) return;

  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (
    !shouldFocusOnLoad({
      hash: location.hash,
      scrollY: window.scrollY,
      navigationType: navigation?.type ?? "navigate",
    })
  ) {
    return;
  }

  // 直前に自分が置いた位置。読者が動かしたかを見分けるために覚えておく（未実施は -1）。
  let placedAt = -1;
  const place = (): void => {
    if (placedAt >= 0 && Math.abs(window.scrollY - placedAt) > 1) return;
    focal.scrollIntoView({ block: "center", behavior: "instant" });
    placedAt = window.scrollY;
  };

  place();
  document.fonts?.ready.then(place);
  if (document.readyState !== "complete") {
    window.addEventListener("load", place, { once: true });
  }
}
