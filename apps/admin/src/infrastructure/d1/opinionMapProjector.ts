import {
  buildDeleteWhere,
  buildUpsert,
  type ContestedPointMapper,
  type OpinionMapInsertMapper,
  type OpinionStanceViewMapper,
  type OutletInsertMapper,
  type SqlStatement,
  type StanceInsertMapper,
  schema,
} from "@clarisse/db";
import type { OpinionMap, Outlet } from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../di/tokens.ts";

const { pMediaOutlet, pOpinionMap, pStance, vOpinionStance, vContestedPoint } = schema;

/**
 * OpinionMap 集約 ＋ 参照媒体 → D1 反映の {@link SqlStatement} 列を組み立てる（純粋・冪等）。
 *
 * コア部分集合 `p_media_outlet`/`p_opinion_map`/`p_stance` と派生ビュー `v_opinion_stance`/
 * `v_contested_point` を写す。子（stance / ビュー）は「全 DELETE → 再 INSERT」で冪等にする。行↔
 * 挿入行の変換は @clarisse/db のマッパー（DI で解決）に委ね、ここは組み立てと順序付けのみを担う。
 */
@injectable()
export class OpinionMapProjector {
  constructor(
    @inject(TOKENS.OUTLET_INSERT_MAPPER) private readonly outletMapper: OutletInsertMapper,
    @inject(TOKENS.OPINION_MAP_INSERT_MAPPER)
    private readonly opinionMapMapper: OpinionMapInsertMapper,
    @inject(TOKENS.STANCE_INSERT_MAPPER) private readonly stanceMapper: StanceInsertMapper,
    @inject(TOKENS.OPINION_STANCE_VIEW_MAPPER)
    private readonly stanceViewMapper: OpinionStanceViewMapper,
    @inject(TOKENS.CONTESTED_POINT_MAPPER) private readonly contestedMapper: ContestedPointMapper,
  ) {}

  /**
   * publish 用の SQL 文列を作る（依存順）。
   * @param opinionMap - 公開する {@link OpinionMap}。
   * @param outlets - 立場が参照する公開済み {@link Outlet}（`outletId` で引ける）。
   * @param issueTitle - 紐づく issue の見出し（`v_contested_point` のラベルに焼き込む）。
   * @param images - 立場 ID → 出典記事の og:image URL（無ければ省略/`null`）。publish 時に取得済み。
   * @returns 反映する {@link SqlStatement} の列。
   * @throws {Error} 立場が参照する媒体が `outlets` に無い場合。
   */
  publishStatements(
    opinionMap: OpinionMap,
    outlets: ReadonlyMap<string, Outlet>,
    issueTitle: I18nText,
    images: ReadonlyMap<string, string | null> = new Map(),
  ): SqlStatement[] {
    const id = opinionMap.id;
    // 立場ごとに媒体を解決しておく（未解決なら閉包違反として落とす）。
    const sources = opinionMap.stances.map((stance) => {
      const outlet = outlets.get(stance.outletId);
      if (!outlet) {
        throw new Error(`opinion map ${id}: referenced outlet not found: ${stance.outletId}`);
      }
      return { stance, outlet, opinionMapId: id };
    });
    const referencedOutlets = [...new Map(sources.map((s) => [s.outlet.id, s.outlet])).values()];

    return [
      // 子・派生ビューを全消し（冪等・削除分の掃除）
      buildDeleteWhere(vOpinionStance, vOpinionStance.opinionMapId, id),
      buildDeleteWhere(vContestedPoint, vContestedPoint.opinionMapId, id),
      buildDeleteWhere(pStance, pStance.opinionMapId, id),
      // 参照媒体 → 意見マップ → 立場 → 派生ビュー
      ...referencedOutlets.map((outlet) =>
        buildUpsert(pMediaOutlet, this.outletMapper.map(outlet)),
      ),
      buildUpsert(pOpinionMap, this.opinionMapMapper.map(opinionMap)),
      // og:image は投影行に載せる（p_stance と描画用ビュー v_opinion_stance の両方）。
      ...opinionMap.stances.map((stance) =>
        buildUpsert(pStance, {
          ...this.stanceMapper.map(stance, id),
          imageUrl: images.get(stance.id) ?? null,
        }),
      ),
      ...sources.map((source) =>
        buildUpsert(vOpinionStance, {
          ...this.stanceViewMapper.map(source),
          imageUrl: images.get(source.stance.id) ?? null,
        }),
      ),
      buildUpsert(vContestedPoint, this.contestedMapper.map(opinionMap, issueTitle)),
    ];
  }

  /**
   * unpublish 用の SQL 文列を作る（意見マップ・立場・派生ビューごと除去。共有マスタは残す）。
   * @param opinionMapId - 取り下げる意見マップの ID。
   * @returns 削除の {@link SqlStatement} 列。
   */
  unpublishStatements(opinionMapId: string): SqlStatement[] {
    return [
      buildDeleteWhere(vOpinionStance, vOpinionStance.opinionMapId, opinionMapId),
      buildDeleteWhere(vContestedPoint, vContestedPoint.opinionMapId, opinionMapId),
      buildDeleteWhere(pStance, pStance.opinionMapId, opinionMapId),
      buildDeleteWhere(pOpinionMap, pOpinionMap.id, opinionMapId),
    ];
  }
}
