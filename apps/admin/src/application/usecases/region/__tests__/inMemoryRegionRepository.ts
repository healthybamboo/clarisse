import type { Region } from "@clarisse/domain";
import type { RegionRepository } from "../../../ports/regionRepository.ts";

/**
 * ユースケーステスト用の in-memory {@link RegionRepository} fake。
 */
export class InMemoryRegionRepository implements RegionRepository {
  readonly store = new Map<string, Region>();

  async findAll(): Promise<Region[]> {
    return [...this.store.values()];
  }

  async findById(id: string): Promise<Region | null> {
    return this.store.get(id) ?? null;
  }

  async save(region: Region): Promise<void> {
    this.store.set(region.id, region);
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}
