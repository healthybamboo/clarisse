import type { Outlet } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { OutletRepository } from "../../ports/outletRepository.ts";

/**
 * ID で 1 件の Outlet を取得するユースケース（編集フォームのプリフィル用）。
 */
@injectable()
export class GetOutlet {
  constructor(@inject(TOKENS.OUTLET_REPOSITORY) private readonly outlets: OutletRepository) {}

  /**
   * ID で Outlet を取得する。
   * @param id - 取得する媒体の ID。
   * @returns 該当する {@link Outlet}。存在しなければ `null`。
   */
  async execute(id: string): Promise<Outlet | null> {
    return this.outlets.findById(id);
  }
}
