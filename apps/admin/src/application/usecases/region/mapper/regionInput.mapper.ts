import { type Mapper, Region } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { NewRegionCommand } from "../newRegionCommand.ts";

/**
 * 検証済みコマンド（{@link NewRegionCommand}）→ ドメイン {@link Region}（T = Region）。
 *
 * 地域コード・表示名は検証済みの値をそのまま用いる（未知コードの検出はエンティティの
 * `isValid()` が担う）。DI で解決する（`@injectable`）。
 */
@injectable()
export class RegionInputMapper implements Mapper<NewRegionCommand, Region> {
  /**
   * 検証済みコマンドをドメイン {@link Region} へ写す。
   * @param input - interface 層で検証済みの {@link NewRegionCommand}。
   * @returns 構築した {@link Region}。
   */
  map(input: NewRegionCommand): Region {
    return new Region({
      id: input.id,
      code: input.code,
      name: input.name,
    });
  }
}
