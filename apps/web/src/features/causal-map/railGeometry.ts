// 因果マップのレール（接続線）の幾何。DOM に触らない純粋な計算だけを置く（テスト対象）。
// 実測とパスの適用は rails.ts（DOM 側）が行う。

/** カードの左端から縦幹までの距離（px）。CSS が空けている左みぞ 20px の内側。 */
export const RAIL_GAP = 12;

/** カード上端から横枝までの距離（px）。見出しの高さに合わせる。 */
export const BRANCH_Y = 26;

/** 1 階層目（焦点に直結する）の縦幹の太さ（px）。 */
export const ROOT_TRUNK_WIDTH = 5;

/** 入れ子の縦幹の太さ（px）。階層が下がるほど細くする。 */
export const NESTED_TRUNK_WIDTH = 3;

/** 枝が幹から分かれるときの曲がりの大きさ（px）。 */
export const CORNER = 12;

/** 入れ子のレールの濃さ（1 階層目より控えめにして階層を出す）。 */
export const NESTED_OPACITY = 0.55;

/**
 * マップ内の座標（マップ左上を原点とする px）。
 * @property x - 横位置（px）。
 * @property y - 縦位置（px）。
 */
export interface Point {
  x: number;
  y: number;
}

/**
 * ノードの確信度（0–100）を枝の太さへ写す。
 *
 * 幹より必ず細くする。同じ太さだと幹と枝の縁がぴったり重なり、その区間だけ濃く見えるため
 * （線の「ガタつき」の原因になる）。
 * @param confidence - 確信度（0–100）。範囲外は丸められる。
 * @param trunkWidth - その階層の幹の太さ（px）。
 * @returns 枝の太さ（px）。1 以上・幹の太さ未満。
 */
export function branchWidth(confidence: number, trunkWidth: number): number {
  const max = Math.max(1, trunkWidth - 1);
  const raw = Math.round((confidence / 100) * max);
  return Math.min(max, Math.max(1, raw));
}

/**
 * 幹からノードへ分かれる枝（角を丸めた L 字）の SVG パス記述を組み立てる。
 *
 * 幹の上（または下）{@link CORNER} px の点から四分円で曲がり、カード左端の高さへ水平に入る。
 * 始点を幹の中心線に置くので、幹と枝は 1 本につながって見える。
 * @param trunk - 幹の x 座標（マップ基準・px）。
 * @param anchor - 枝がノードへ入る点（カード左端・見出しの高さ）。
 * @param fromAbove - 幹の上側から下りてくるなら `true`、下側から上がるなら `false`。
 * @returns SVG の `d` 属性に入れるパス記述。
 */
export function branchPath(trunk: number, anchor: Point, fromAbove: boolean): string {
  const start = fromAbove ? anchor.y - CORNER : anchor.y + CORNER;
  return `M ${trunk} ${start} Q ${trunk} ${anchor.y} ${trunk + CORNER} ${anchor.y} L ${anchor.x} ${anchor.y}`;
}

/**
 * 焦点ノードと幹をつなぐ横棒（直線）の SVG パス記述を組み立てる。
 *
 * 焦点は幹の途中に位置するので、枝のように曲げず水平にまっすぐ入れる。幹はこの点から
 * 上（原因）と下（未来）へ二股に伸びる形になる。
 * @param trunk - 幹の x 座標（マップ基準・px）。
 * @param anchor - 焦点カードの左端・高さ中央の点。
 * @returns SVG の `d` 属性に入れるパス記述。
 */
export function focalPath(trunk: number, anchor: Point): string {
  return `M ${trunk} ${anchor.y} L ${anchor.x} ${anchor.y}`;
}

/**
 * 縦幹（直線）の SVG パス記述を組み立てる。
 * @param x - 幹の x 座標（マップ基準・px）。
 * @param top - 上端の y 座標（px）。
 * @param bottom - 下端の y 座標（px）。
 * @returns SVG の `d` 属性に入れるパス記述。
 */
export function trunkPath(x: number, top: number, bottom: number): string {
  return `M ${x} ${top} L ${x} ${bottom}`;
}
