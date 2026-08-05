// 境界（HTML フォーム）の検証。ここを通った後は型を信じてドメインへ写す。
import { AdSlotMode } from "@clarisse/domain";
import { z } from "zod";

/**
 * 広告枠の保存フォーム。
 *
 * URL の形やドメインの不変条件（直販なら素材が揃っているか）はここでは見ない——それは
 * {@link import("@clarisse/domain").AdSlot} の責務。ここは「フォームの形」だけを保証する。
 */
export const AdSlotInputSchema = z.object({
  mode: z.nativeEnum(AdSlotMode),
  imageUrl: z.string().trim().default(""),
  linkUrl: z.string().trim().default(""),
  advertiser: z.string().trim().default(""),
  alt: z.string().trim().default(""),
  note: z.string().trim().default(""),
});

/** 検証済みの広告枠フォーム入力。 */
export type AdSlotInput = z.infer<typeof AdSlotInputSchema>;
