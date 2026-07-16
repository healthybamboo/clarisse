import type { Outlet } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { OutletRepository } from "../../ports/outletRepository.ts";
import type { OutletInputMapper } from "./mapper/outletInput.mapper.ts";
import type { NewOutletCommand } from "./newOutletCommand.ts";
import { OutletValidationError } from "./outletValidationError.ts";

/**
 * Outlet を新規作成するユースケース。
 *
 * interface 層で検証済みのコマンドを受け取り、ドメイン {@link Outlet} へ写す → 不変条件を検証 →
 * 既存 ID が無いことを確認して保存する（生入力の parse は interface の責務で、ここでは行わない）。
 */
@injectable()
export class CreateOutlet {
  constructor(
    @inject(TOKENS.OUTLET_REPOSITORY) private readonly repository: OutletRepository,
    @inject(TOKENS.OUTLET_INPUT_MAPPER) private readonly mapper: OutletInputMapper,
  ) {}

  /**
   * 検証済みコマンドを保存して、作成した Outlet を返す。
   * @param command - interface 層で検証済みの {@link NewOutletCommand}。
   * @returns 作成した {@link Outlet}。
   * @throws {OutletValidationError} ドメイン不変条件を満たさない場合。
   * @throws {Error} 同じ ID の Outlet が既に存在する場合。
   */
  async execute(command: NewOutletCommand): Promise<Outlet> {
    const outlet = this.mapper.map(command);
    if (!outlet.isValid()) {
      throw new OutletValidationError(outlet);
    }
    if (await this.repository.findById(outlet.id)) {
      throw new Error(`outlet already exists: ${outlet.id}`);
    }
    await this.repository.save(outlet);
    return outlet;
  }
}
