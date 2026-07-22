// HTTP ルート入力（admin の Region 作成/更新）の境界検証。フォームは平坦なフィールド（nameEn/nameJa）で
// POST されるので、zod で形・必須・enum を検証しつつ {@link NewRegionCommand} 形（name を I18nText へ畳む）に
// 変換する。ルート(interface)がここで parse し、検証済みコマンドをユースケースへ渡す（ユースケースは parse しない）。
import { RegionCode } from "@clarisse/domain";
import { z } from "zod";
import type { NewRegionCommand } from "../../../application/usecases/region/newRegionCommand.ts";

/**
 * Region 作成/更新の HTTP 入力スキーマ。平坦なフォーム値を parse し、{@link NewRegionCommand} へ変換する。
 *
 * ドメイン固有の不変条件（表示名 EN 非空）はここでは検証せず、`Region.isValid()`（ユースケース）に委ねる。
 */
export const NewRegionInputSchema = z
  .object({
    id: z.string().min(1),
    code: z.nativeEnum(RegionCode),
    nameEn: z.string(),
    nameJa: z.string(),
  })
  .transform(
    (v): NewRegionCommand => ({
      id: v.id,
      code: v.code,
      name: { en: v.nameEn, ja: v.nameJa },
    }),
  );
