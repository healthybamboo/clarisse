// Cloudflare Web Analytics（RUM）を GraphQL Analytics API で読む {@link PageViewSource} 実装。
// ビーコンは reader（BaseLayout）が出しており、ここは**読むだけ**。書き込みも計測もしない。
import { inject, injectable } from "tsyringe";
import type {
  PagePathViews,
  PageViewQuery,
  PageViewSource,
} from "../../application/ports/pageViewSource.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { AnalyticsConfig } from "../config/types.ts";

/** Cloudflare GraphQL Analytics API のエンドポイント。 */
const GRAPHQL_ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";

/**
 * パス別の閲覧実績を取る問い合わせ。
 *
 * `rumPageloadEventsAdaptiveGroups` は Web Analytics（RUM）の集計データセットで、Account の下に
 * ぶら下がる。`orderBy` はサーバ側の並べ替えだが、**返ってきた順を信用せず呼び出し側でも並べ直す**
 * （並べ替えの指定名が変わっても壊れないようにする）。
 *
 * **並べ替えは PV（`count`）で行う。`visits` ではない。** Web Analytics の `visits` は「サイトの外から
 * 入ってきた回数」なので、トップや一覧から辿って読まれた記事は 0 のままになる。実測でも記事の
 * 大半が `visits: 0` に並び、順位が付かなかった。「いま読まれている」が知りたいのは読まれた回数。
 *
 * `bot: 0` でボットを除く（Web Analytics 側がボットと判定したぶん）。JS を実行するスキャナが
 * 記事を踏むと順位に混ざるため。
 *
 * `requestHost` でホストも絞る。**1 つの計測サイトが本番と staging の両方を覆っていることがある**
 * ——実際にそうなっており、絞らないと本番の順位が staging の動作確認に埋もれた（stg 570pv に対して
 * 本番 160pv）。`$host` に `null` を渡せばこの条件は無視される（GraphQL の既定動作）。
 */
const TOP_PATHS_QUERY = `query ClarisseTopPaths($accountTag: String!, $siteTag: String!, $since: Time!, $until: Time!, $limit: Int!, $host: String) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      rumPageloadEventsAdaptiveGroups(
        filter: {
          siteTag: $siteTag
          datetime_geq: $since
          datetime_leq: $until
          bot: 0
          requestHost: $host
        }
        limit: $limit
        orderBy: [count_DESC]
      ) {
        count
        sum { visits }
        dimensions { requestPath }
      }
    }
  }
}`;

/** GraphQL のエラー 1 件。 */
interface GraphQlError {
  message: string;
}

/** 集計 1 行（1 パスぶん）。 */
interface RumGroup {
  count: number;
  sum: { visits: number };
  dimensions: { requestPath: string };
}

/** `viewer.accounts[]` の 1 件。 */
interface RumAccount {
  rumPageloadEventsAdaptiveGroups: RumGroup[];
}

/** GraphQL 応答（必要な項目だけ）。 */
interface RumResponse {
  data: { viewer: { accounts: RumAccount[] } | null } | null;
  errors?: GraphQlError[];
}

/**
 * Cloudflare Web Analytics からパス別の閲覧実績を読むアダプタ。
 *
 * トークンは publish と共有で、**D1:Edit に加えて Account Analytics:Read が要る**（片方しか
 * 無いとここだけ 403 になる）。設定が無い環境ではそもそも登録しないので、本クラスは
 * 「設定がある」前提で動く。
 */
@injectable()
export class CloudflareWebAnalyticsSource implements PageViewSource {
  constructor(@inject(TOKENS.ANALYTICS_CONFIG) private readonly config: AnalyticsConfig) {}

  /**
   * 閲覧の多いパスを取る。
   * @param query - 集計条件（{@link PageViewQuery}）。
   * @returns PV の多い順の {@link PagePathViews}。実績が無ければ空配列。
   * @throws {Error} HTTP が失敗した、または GraphQL がエラーを返した場合。
   */
  async topPaths(query: PageViewQuery): Promise<PagePathViews[]> {
    const response = await fetch(GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: TOP_PATHS_QUERY,
        variables: {
          accountTag: this.config.accountId,
          siteTag: this.config.siteTag,
          since: query.sinceIso,
          until: query.untilIso,
          limit: query.limit,
          host: query.host,
        },
      }),
    });
    if (!response.ok) {
      throw new Error(
        `Cloudflare Analytics の呼び出しに失敗しました（HTTP ${response.status}）。` +
          "publish と共有の API トークンに Account Analytics:Read 権限があるか確認してください。",
      );
    }
    const body = (await response.json()) as RumResponse;
    // GraphQL は HTTP 200 のままエラーを返す。ここで落とさないと「実績 0 件」と区別が付かない。
    if (body.errors && body.errors.length > 0) {
      throw new Error(
        `Cloudflare Analytics がエラーを返しました: ${body.errors.map((e) => e.message).join(" / ")}`,
      );
    }
    const groups = body.data?.viewer?.accounts[0]?.rumPageloadEventsAdaptiveGroups ?? [];
    return (
      groups
        .map((group) => ({
          path: group.dimensions.requestPath,
          visits: group.sum.visits,
          views: group.count,
        }))
        // PV の多い順。同数なら外から入ってきた回数で割る（どちらも同じなら元の順のまま）。
        .sort((a, b) => b.views - a.views || b.visits - a.visits)
    );
  }
}
