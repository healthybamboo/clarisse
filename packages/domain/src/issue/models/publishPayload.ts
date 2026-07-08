// D1 publish 用の DTO。Mapper のファイルには書かず、ドメイン（issue）に置く。
import type { Category } from "../../category/models/category";
import type { Issue } from "./issue";

/**
 * D1 へ publish するペイロード（カテゴリ＋配信イシュー）。
 * @property categories 重複排除済みのカテゴリ。
 * @property issues 配信用に写したイシュー。
 */
export interface PublishPayload {
  categories: Category[];
  issues: Issue[];
}
