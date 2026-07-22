import type { Region } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { RegionRepository } from "../../ports/regionRepository.ts";

/**
 * ID で 1 件の Region を取得するユースケース（編集フォームのプリフィル用）。
 */
@injectable()
export class GetRegion {
  constructor(@inject(TOKENS.REGION_REPOSITORY) private readonly regions: RegionRepository) {}

  /**
   * ID で Region を取得する。
   * @param id - 取得する地域の ID。
   * @returns 該当する {@link Region}。存在しなければ `null`。
   */
  async execute(id: string): Promise<Region | null> {
    return this.regions.findById(id);
  }
}
