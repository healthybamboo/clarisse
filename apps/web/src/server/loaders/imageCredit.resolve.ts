/**
 * 画像クレジットの列（媒体名・記事 URL）を表示用の形へ解決する（純粋関数）。
 *
 * 借りた画像には**必ず**出所が入るが、旧データや自前入稿では空になる。片方だけ埋まっている
 * 中途半端な行はクレジットとして出せない（媒体名だけでは遷移先が無く、URL だけでは誰の画像か
 * 分からない）ので、**両方そろっているときだけ**返す。
 * @param outlet - `hero_image_credit_outlet` の値。
 * @param url - `hero_image_credit_url` の値。
 * @returns 出所。そろっていなければ `null`。
 */
export function resolveImageCredit(
  outlet: string | null,
  url: string | null,
): { outlet: string; url: string } | null {
  if (outlet === null || url === null) return null;
  if (outlet.trim().length === 0 || url.trim().length === 0) return null;
  return { outlet, url };
}
