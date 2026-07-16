import type { Outlet } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { OutletRepository } from "../../ports/outletRepository.ts";

/**
 * すべての Outlet を取得するユースケース（一覧表示用）。
 */
@injectable()
export class GetOutlets {
  constructor(@inject(TOKENS.OUTLET_REPOSITORY) private readonly outlets: OutletRepository) {}

  /**
   * すべての Outlet を取得する。
   * @returns Outlet の配列。1 件も無ければ空配列。
   */
  async execute(): Promise<Outlet[]> {
    return this.outlets.findAll();
  }
}
