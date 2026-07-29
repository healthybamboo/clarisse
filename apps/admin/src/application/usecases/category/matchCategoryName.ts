// AI が返した「カテゴリ名」を登録済みカテゴリへ照合する純粋関数。AI に勝手なカテゴリを作らせない
// ための最後の砦で、一致しなければ `null`（＝未選択）に落とす。特定のカテゴリ（例「速報」）へ
// 暗黙にフォールバックしない——それをやると全記事が同じカテゴリに寄る。
import type { Category } from "@clarisse/domain";
import { t } from "@clarisse/i18n";

/**
 * 照合キーを正規化する（大文字小文字・空白・区切り記号のゆれを吸収する）。
 * @param value - 正規化する文字列。
 * @returns 小文字化し、空白と区切り記号を除いたキー。
 */
function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s　&＆・･,、/]+/g, "");
}

/**
 * AI が返したカテゴリ名を登録済みカテゴリへ照合する（純粋関数）。
 *
 * 表示名（EN / JA）と slug のいずれかに、正規化した上で一致すればそのカテゴリを返す
 * （`Climate & Environment` ↔ `climate&environment` のような表記ゆれは吸収する）。
 * **一致しなければ `null`**（＝未選択）を返し、勝手な既定カテゴリへは寄せない
 * （既定に寄せると「先頭のカテゴリに全部当たる」のと同じ偏りを再現してしまう）。
 * 同じキーを持つカテゴリが複数あるときは、引数の並びで先に来たほうを優先する。
 * @param categories - 登録済みカテゴリ（照合先）。
 * @param name - AI が返したカテゴリ名。`null` / 空文字なら照合しない。
 * @returns 一致した {@link Category}。一致しなければ `null`。
 */
export function matchCategoryName(
  categories: readonly Category[],
  name: string | null | undefined,
): Category | null {
  if (name === null || name === undefined) return null;
  const key = normalize(name);
  if (key.length === 0) return null;
  for (const category of categories) {
    const keys = [t(category.name, "en"), t(category.name, "ja"), category.slug.value];
    if (keys.some((candidate) => normalize(candidate) === key)) return category;
  }
  return null;
}
