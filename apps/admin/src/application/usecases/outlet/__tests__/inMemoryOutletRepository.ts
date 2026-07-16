import type { Outlet } from "@clarisse/domain";
import type { OutletRepository } from "../../../ports/outletRepository.ts";

/**
 * ユースケーステスト用の in-memory {@link OutletRepository} fake。
 */
export class InMemoryOutletRepository implements OutletRepository {
  readonly store = new Map<string, Outlet>();

  async findAll(): Promise<Outlet[]> {
    return [...this.store.values()];
  }

  async findById(id: string): Promise<Outlet | null> {
    return this.store.get(id) ?? null;
  }

  async save(outlet: Outlet): Promise<void> {
    this.store.set(outlet.id, outlet);
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}
