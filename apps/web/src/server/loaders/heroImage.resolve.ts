/**
 * 記事の主役画像の URL を表示用に解決する（純粋関数）。
 *
 * **出所（媒体名・記事 URL）が入っている画像は借り物なので出さない。** クレジットを添えても、
 * 他社（多くは通信社が権利を持つ）の報道写真を自社記事の主役として載せる根拠にはならない
 * ——という判断で借用そのものをやめた。ただし**やめる前に公開した行は配信側に残っている**ので、
 * 読み取り時に落として旧データにも同じ判断を効かせる。カードに至っては出所を出す場所が無いまま
 * 画像だけ見せていたので、なおさら残せない。
 *
 * 落とした結果 `null` になった記事は、reader が代替ビジュアルを描く。
 * @param url - `hero_image_url` の値。
 * @param creditOutlet - `hero_image_credit_outlet` の値。借用の目印。
 * @param creditUrl - `hero_image_credit_url` の値。借用の目印。
 * @returns 出してよい画像 URL。借り物・未設定なら `null`。
 */
export function resolveHeroImageUrl(
  url: string | null,
  creditOutlet: string | null,
  creditUrl: string | null,
): string | null {
  if (url === null || url.trim().length === 0) return null;
  // 片側だけ埋まった中途半端な行も借用として扱う（自前入稿には出所が入らない）。
  if (isFilled(creditOutlet) || isFilled(creditUrl)) return null;
  return url;
}

/**
 * 値が空でない文字列かを返す。
 * @param value - 判定する値。
 * @returns 空白のみでない文字列なら `true`。
 */
function isFilled(value: string | null): boolean {
  return value !== null && value.trim().length > 0;
}
