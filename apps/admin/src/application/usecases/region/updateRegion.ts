import type { Region } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { RegionRepository } from "../../ports/regionRepository.ts";
import type { RegionInputMapper } from "./mapper/regionInput.mapper.ts";
import type { NewRegionCommand } from "./newRegionCommand.ts";
import { RegionValidationError } from "./regionValidationError.ts";

/**
 * 既存の Region を更新するユースケース。
 *
 * interface 層で検証済みのコマンドを受け取り、ドメイン {@link Region} へ写す → 不変条件を検証 →
 * 対象が存在することを確認して保存する（生入力の parse は interface の責務で、ここでは行わない）。
 */
@injectable()
export class UpdateRegion {
  constructor(
    @inject(TOKENS.REGION_REPOSITORY) private readonly repository: RegionRepository,
    @inject(TOKENS.REGION_INPUT_MAPPER) private readonly mapper: RegionInputMapper,
  ) {}

  /**
   * 検証済みコマンドを保存して、更新後の Region を返す。
   * @param command - interface 層で検証済みの {@link NewRegionCommand}。
   * @returns 更新後の {@link Region}。
   * @throws {RegionValidationError} ドメイン不変条件を満たさない場合。
   * @throws {Error} 対象の Region が存在しない場合。
   */
  async execute(command: NewRegionCommand): Promise<Region> {
    const region = this.mapper.map(command);
    if (!region.isValid()) {
      throw new RegionValidationError(region);
    }
    if (!(await this.repository.findById(region.id))) {
      throw new Error(`region not found: ${region.id}`);
    }
    await this.repository.save(region);
    return region;
  }
}
