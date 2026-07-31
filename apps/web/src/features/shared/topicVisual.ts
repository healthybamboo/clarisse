// アイキャッチの代替ビジュアル（純粋関数）。
//
// **他社の報道写真は使わない。** クレジットを添えても、他社（多くは通信社が権利を持つ）の写真を
// 自社記事の主役として掲載する根拠にはならず、`og:image` は第三者サイトへの利用許諾でもない。
// 代わりに、カテゴリ色と slug から**決定的に**作る抽象的な図柄を出す。第三者の著作物を含まないので
// 権利の問題が生じず、記事ごとに違う見た目になるので一覧が単調にもならない。

/** 図柄の指定（呼び出し側が CSS へ流し込む）。 */
export interface TopicVisual {
  /** 背景グラデーションの角度（deg）。 */
  angle: number;
  /** 1 つめの光源の位置（%）。 */
  spotA: { x: number; y: number };
  /** 2 つめの光源の位置（%）。 */
  spotB: { x: number; y: number };
  /** カテゴリ配色トークン（`--cause` など）。色そのものはテーマが決める。 */
  colorToken: string;
}

/**
 * 文字列から安定した整数ハッシュを作る（純粋関数）。
 *
 * 同じ slug なら**いつでも同じ図柄**になる必要がある（デプロイやリクエストで揺れると、読者には
 * 記事の見た目が勝手に変わったように見える）。乱数は使わない。
 * @param value - ハッシュする文字列。
 * @returns 非負の整数。
 */
export function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * 記事の slug とカテゴリ色から図柄を決める（純粋関数）。
 * @param slug - 記事の slug。
 * @param colorToken - カテゴリ配色トークン（例 `--cause`）。
 * @returns 図柄の指定（{@link TopicVisual}）。
 */
export function buildTopicVisual(slug: string, colorToken: string): TopicVisual {
  const hash = hashString(slug);
  return {
    // 斜めに流す。真横・真縦は平板に見えるので 20–160 度に寄せる。
    angle: 20 + (hash % 141),
    spotA: { x: 12 + ((hash >> 4) % 40), y: 15 + ((hash >> 7) % 35) },
    spotB: { x: 55 + ((hash >> 11) % 35), y: 55 + ((hash >> 14) % 35) },
    colorToken,
  };
}

/**
 * 図柄を `background` の値へ組み立てる（純粋関数）。
 *
 * カテゴリ色を薄く 3 枚重ねる。色はテーマのトークン越しに参照するので、明暗テーマの切り替えに
 * そのまま追従する。
 * @param visual - 図柄の指定。
 * @returns `style` の `background` に入れる値。
 */
export function topicVisualBackground(visual: TopicVisual): string {
  const color = `var(${visual.colorToken})`;
  return [
    `radial-gradient(circle at ${visual.spotA.x}% ${visual.spotA.y}%, color-mix(in srgb, ${color} 42%, transparent) 0%, transparent 55%)`,
    `radial-gradient(circle at ${visual.spotB.x}% ${visual.spotB.y}%, color-mix(in srgb, ${color} 26%, transparent) 0%, transparent 60%)`,
    `linear-gradient(${visual.angle}deg, color-mix(in srgb, ${color} 22%, transparent), color-mix(in srgb, ${color} 6%, transparent))`,
  ].join(", ");
}
