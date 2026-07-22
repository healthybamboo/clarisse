import type { Region } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { RegionRepository } from "../../ports/regionRepository.ts";
import type { RegionInputMapper } from "./mapper/regionInput.mapper.ts";
import type { NewRegionCommand } from "./newRegionCommand.ts";
import { RegionValidationError } from "./regionValidationError.ts";

/**
 * Region を新規作成するユースケース。
 *
 * interface 層で検証済みのコマンドを受け取り、ドメイン {@link Region} へ写す → 不変条件を検証 →
 * 既存 ID が無いことを確認して保存する（生入力の parse は interface の責務で、ここでは行わない）。
 */
@injectable()
export class CreateRegion {
  constructor(
    @inject(TOKENS.REGION_REPOSITORY) private readonly repository: RegionRepository,
    @inject(TOKENS.REGION_INPUT_MAPPER) private readonly mapper: RegionInputMapper,
  ) {}

  /**
   * 検証済みコマンドを保存して、作成した Region を返す。
   * @param command - interface 層で検証済みの {@link NewRegionCommand}。
   * @returns 作成した {@link Region}。
   * @throws {RegionValidationError} ドメイン不変条件を満たさない場合。
   * @throws {Error} 同じ ID の Region が既に存在する場合。
   */
  async execute(command: NewRegionCommand): Promise<Region> {
    const region = this.mapper.map(command);
    if (!region.isValid()) {
      throw new RegionValidationError(region);
    }
    if (await this.repository.findById(region.id)) {
      throw new Error(`region already exists: ${region.id}`);
    }
    await this.repository.save(region);
    return region;
  }
}
