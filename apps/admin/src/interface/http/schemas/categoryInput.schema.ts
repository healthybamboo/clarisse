// HTTP ルート入力（admin の Category 作成/更新）の境界検証。フォームは平坦なフィールド（nameEn/nameJa）で
// POST されるので、zod で形・必須・enum を検証しつつ {@link NewCategoryCommand} 形（name を I18nText へ畳む）に
// 変換する。ルート(interface)がここで parse し、検証済みコマンドをユースケースへ渡す（ユースケースは parse しない）。
import { PublishStatus } from "@clarisse/domain";
import { z } from "zod";
import type { NewCategoryCommand } from "../../../application/usecases/category/newCategoryCommand.ts";

/**
 * Category 作成/更新の HTTP 入力スキーマ。平坦なフォーム値を parse し、{@link NewCategoryCommand} へ変換する。
 *
 * ドメイン固有の不変条件（slug 許可形・表示名 EN 非空）はここでは検証せず、VO の `Slug.of` と
 * `Category.isValid()`（ユースケース）に委ねる。
 */
export const NewCategoryInputSchema = z
  .object({
    id: z.string().min(1),
    slug: z.string(),
    nameEn: z.string(),
    nameJa: z.string(),
    colorToken: z.string(),
    status: z.nativeEnum(PublishStatus),
  })
  .transform(
    (v): NewCategoryCommand => ({
      id: v.id,
      slug: v.slug,
      name: { en: v.nameEn, ja: v.nameJa },
      colorToken: v.colorToken,
      status: v.status,
    }),
  );
