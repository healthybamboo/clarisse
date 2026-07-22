import type { Region } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { RegionRepository } from "../../ports/regionRepository.ts";

/**
 * すべての Region を取得するユースケース（一覧表示・選択肢用）。
 */
@injectable()
export class GetRegions {
  constructor(@inject(TOKENS.REGION_REPOSITORY) private readonly regions: RegionRepository) {}

  /**
   * すべての Region を取得する。
   * @returns Region の配列。1 件も無ければ空配列。
   */
  async execute(): Promise<Region[]> {
    return this.regions.findAll();
  }
}
