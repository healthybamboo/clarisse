import { type Mapper, Outlet, Slug } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { NewOutletCommand } from "../newOutletCommand.ts";

/**
 * 検証済みコマンド（{@link NewOutletCommand}）→ ドメイン {@link Outlet}（T = Outlet）。
 *
 * slug は VO の `Slug.of` で境界検証する（不正なら `InvalidSlugError` を送出）。表示名・種別・状態は
 * 検証済みの値をそのまま用いる。DI で解決する（`@injectable`）。
 */
@injectable()
export class OutletInputMapper implements Mapper<NewOutletCommand, Outlet> {
  /**
   * 検証済みコマンドをドメイン {@link Outlet} へ写す。
   * @param input - interface 層で検証済みの {@link NewOutletCommand}。
   * @returns 構築した {@link Outlet}。
   * @throws {import("@clarisse/domain").InvalidValueError} slug が不正な場合。
   */
  map(input: NewOutletCommand): Outlet {
    return new Outlet({
      id: input.id,
      slug: Slug.of(input.slug),
      name: input.name,
      type: input.type,
      regionCode: input.regionCode,
      status: input.status,
    });
  }
}
