// HTTP ルート入力（admin の Outlet 作成/更新）の境界検証。フォームは平坦なフィールド（name_en/name_ja）で
// POST されるので、zod で形・必須・enum を検証しつつ {@link NewOutletCommand} 形（name を I18nText へ畳む）に
// 変換する。ルート(interface)がここで parse し、検証済みコマンドをユースケースへ渡す（ユースケースは parse しない）。
import { MediaType, PublishStatus, RegionCode } from "@clarisse/domain";
import { z } from "zod";
import type { NewOutletCommand } from "../../../application/usecases/outlet/newOutletCommand.ts";

/**
 * Outlet 作成/更新の HTTP 入力スキーマ。平坦なフォーム値を parse し、{@link NewOutletCommand} へ変換する。
 *
 * ドメイン固有の不変条件（slug 許可形・表示名 EN 非空）はここでは検証せず、VO の `Slug.of` と
 * `Outlet.isValid()`（ユースケース）に委ねる。
 */
export const NewOutletInputSchema = z
  .object({
    id: z.string().min(1),
    slug: z.string(),
    nameEn: z.string(),
    nameJa: z.string(),
    type: z.nativeEnum(MediaType),
    regionCode: z.nativeEnum(RegionCode).default(RegionCode.International),
    status: z.nativeEnum(PublishStatus),
  })
  .transform(
    (v): NewOutletCommand => ({
      id: v.id,
      slug: v.slug,
      name: { en: v.nameEn, ja: v.nameJa },
      type: v.type,
      regionCode: v.regionCode,
      status: v.status,
    }),
  );
