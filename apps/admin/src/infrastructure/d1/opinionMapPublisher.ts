import type { OpinionMap, Outlet } from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import type { OgImageFetcher } from "../../application/ports/ogImageFetcher.ts";
import type { OpinionMapPublisher } from "../../application/ports/opinionMapPublisher.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { D1StatementSink } from "./d1StatementSink.ts";
import type { OpinionMapProjector } from "./opinionMapProjector.ts";

/**
 * OpinionMap 集約の D1 配信実装（{@link OpinionMapPublisher}）。
 *
 * {@link OpinionMapProjector} で SQL 文列に写し、{@link D1StatementSink} へ委譲して反映する（ローカルは
 * wrangler、remote は D1 REST API、と実行手段は sink 側で切り替わる）。`D1IssuePublisher` と同じく
 * sink 抽象に依存するので remote/local どちらの構成でも DI 解決できる（`WranglerD1Publisher` を直接
 * 注入すると remote 構成では未登録＝起動時に落ちる）。
 */
@injectable()
export class D1OpinionMapPublisher implements OpinionMapPublisher {
  constructor(
    @inject(TOKENS.OPINION_MAP_PROJECTOR) private readonly projector: OpinionMapProjector,
    @inject(TOKENS.D1_STATEMENT_SINK) private readonly sink: D1StatementSink,
    @inject(TOKENS.OG_IMAGE_FETCHER) private readonly ogImages: OgImageFetcher,
  ) {}

  /**
   * 意見マップ（と参照媒体）を D1 へ反映する。
   *
   * publish 時に各立場の出典記事から og:image を取得し（取れなければ null）、投影行に載せる。
   * @param opinionMap - 公開する {@link OpinionMap}。
   * @param outlets - 立場が参照する公開済み {@link Outlet}（`outletId` で引ける）。
   * @param issueTitle - 紐づく issue の見出し（`v_contested_point` のラベルに焼き込む）。
   */
  async publish(
    opinionMap: OpinionMap,
    outlets: ReadonlyMap<string, Outlet>,
    issueTitle: I18nText,
  ): Promise<void> {
    const images = await this.fetchImages(opinionMap);
    await this.sink.apply(
      this.projector.publishStatements(opinionMap, outlets, issueTitle, images),
    );
  }

  /**
   * 各立場の出典記事から og:image を並行取得し、立場 ID → 画像 URL の索引にする。
   * @param opinionMap - 対象の {@link OpinionMap}。
   * @returns 立場 ID → og:image URL（取れなければ `null`）の索引。
   */
  private async fetchImages(opinionMap: OpinionMap): Promise<Map<string, string | null>> {
    const entries = await Promise.all(
      opinionMap.stances.map(
        async (stance) =>
          [
            stance.id,
            stance.sourceUrl.trim().length > 0 ? await this.ogImages.fetch(stance.sourceUrl) : null,
          ] as const,
      ),
    );
    return new Map(entries);
  }

  /**
   * 意見マップを D1 から除去する。
   * @param opinionMapId - 取り下げる意見マップの ID。
   */
  async unpublish(opinionMapId: string): Promise<void> {
    await this.sink.apply(this.projector.unpublishStatements(opinionMapId));
  }
}
