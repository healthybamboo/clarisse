// ローカル/E2E 用シード。公開済みサンプル Issue（因果マップ付き）を編集元(MariaDB) へ投入し、
// PublishIssues で配信 D1 へ写像するまでを一発で流す。冪等（再実行しても重複しない）。
//
// 実行: `pnpm --filter clarisse-admin seed`（cwd=apps/admin）。publish 先はローカル web の D1
// （`apps/web/.wrangler/state`）。MariaDB が要る（`pnpm db:up`）。
import "reflect-metadata";
import { resolve } from "node:path";
import { buildUpsert, schema } from "@clarisse/db";
import {
  deriveBucket,
  EpistemicLabel,
  MediaType,
  NodePosition,
  OpinionAxis,
  OpinionMap,
  Outlet,
  PositionValue,
  PublishStatus,
  RegionCode,
  Slug,
  Stance,
} from "@clarisse/domain";
import { type I18nText, packI18n } from "@clarisse/i18n";
import type { NewIssueCommand } from "../application/usecases/issue/newIssueCommand.ts";
import { PublishIssues } from "../application/usecases/issue/publishIssues.ts";
import { buildContainer } from "../di/container.ts";
import { TOKENS } from "../di/tokens.ts";
import { D1OpinionMapPublisher } from "../infrastructure/d1/opinionMapPublisher.ts";
import { migrateMariaDb } from "../infrastructure/mariadb/db.ts";
import { categories } from "../infrastructure/mariadb/schema/index.ts";

// publish 先をローカル web の D1 に既定で向ける（明示指定があれば尊重）。loadConfig を呼ぶ
// buildContainer() より前に設定する（import は副作用で loadConfig を呼ばない）。
if (!process.env.CLARISSE_WRANGLER_CWD) {
  process.env.CLARISSE_WRANGLER_CWD = resolve(process.cwd(), "../web");
}

type NodeCmd = NewIssueCommand["causalMap"]["nodes"][number];
type EdgeCmd = NewIssueCommand["causalMap"]["edges"][number];

function i18n(en: string, ja: string): I18nText {
  return { en, ja };
}

function node(
  id: string,
  position: NodePosition,
  title: I18nText,
  description: I18nText,
  confidence: number,
  label: EpistemicLabel,
  parentId: string | null,
  order: number,
): NodeCmd {
  return { id, position, title, description, confidence, label, parentId, order };
}

function edge(id: string, fromNodeId: string, toNodeId: string, weight: number): EdgeCmd {
  return { id, fromNodeId, toNodeId, weight };
}

const CATEGORY = {
  id: "cat-economy",
  slug: "economy",
  name: i18n("Economy", "経済"),
  colorToken: "--cat-econ",
};

/** サンプル: 円安トピック（原因/未来を入れ子で持つ因果マップ）。 */
const SAMPLE: NewIssueCommand = {
  id: "topic-yen-160",
  slug: "yen-160",
  categoryId: CATEGORY.id,
  title: i18n("Yen breaks 160 against the dollar", "円、1ドル160円突破"),
  lead: i18n(
    "A wide US-Japan rate gap is driving yen selling, feeding through to import prices and households.",
    "日米の金利差を背景に円売りが加速。輸入物価の上昇を通じて家計や企業に幅広く波及するとみられます。",
  ),
  status: PublishStatus.Published,
  publishedAt: "2026-07-16T00:00:00Z",
  heroImageUrl: null,
  causalMap: {
    nodes: [
      node(
        "yen-focal",
        NodePosition.Focal,
        i18n("Yen breaks 160", "円160円突破"),
        i18n("", ""),
        90,
        EpistemicLabel.Fact,
        null,
        0,
      ),
      node(
        "yen-c1",
        NodePosition.Cause,
        i18n("Wide US-Japan rate gap", "日米の大きな金利差"),
        i18n(
          "US high, Japan low — the wider the gap, the more the yen is sold.",
          "米国が高金利・日本が低金利。差が開くほど円は売られやすい。",
        ),
        78,
        EpistemicLabel.Fact,
        "yen-focal",
        0,
      ),
      node(
        "yen-c1a",
        NodePosition.Cause,
        i18n("US rates stay high", "米国の高金利が長期化"),
        i18n("Sticky inflation keeps US rates elevated.", "インフレ対応で米金利が高止まりする。"),
        66,
        EpistemicLabel.Background,
        "yen-c1",
        0,
      ),
      node(
        "yen-c1b",
        NodePosition.Cause,
        i18n("BOJ cautious on hikes", "日銀が利上げに慎重"),
        i18n(
          "Growth concerns make the BOJ slow to raise rates.",
          "景気配慮から日銀は利上げに動きにくい。",
        ),
        70,
        EpistemicLabel.Background,
        "yen-c1",
        1,
      ),
      node(
        "yen-c2",
        NodePosition.Cause,
        i18n("Speculative yen selling", "投機筋の円売り"),
        i18n(
          "Short-term flows may amplify the move (disputed).",
          "短期筋の売りが変動を増幅させるとの見方（諸説あり）。",
        ),
        30,
        EpistemicLabel.Disputed,
        "yen-focal",
        2,
      ),
      node(
        "yen-f1",
        NodePosition.Future,
        i18n("Import prices squeeze households", "輸入物価高で家計を圧迫"),
        i18n(
          "Higher import costs feed into food and energy bills.",
          "輸入コスト上昇が食品・光熱費に波及する。",
        ),
        72,
        EpistemicLabel.Prediction,
        "yen-focal",
        3,
      ),
      node(
        "yen-f1a",
        NodePosition.Future,
        i18n("Real wages stagnate", "実質賃金の伸び悩み"),
        i18n(
          "Prices outpace wages, eroding purchasing power.",
          "物価に賃金が追いつかず購買力が目減りする。",
        ),
        60,
        EpistemicLabel.Prediction,
        "yen-f1",
        4,
      ),
      node(
        "yen-f2",
        NodePosition.Future,
        i18n("Tailwind for exports and tourism", "輸出・観光に追い風"),
        i18n(
          "A weak yen lifts export margins and inbound demand.",
          "円安で輸出採算とインバウンド需要が改善する。",
        ),
        55,
        EpistemicLabel.Prediction,
        "yen-focal",
        5,
      ),
    ],
    edges: [
      edge("yen-e1", "yen-c1", "yen-focal", 0.8),
      edge("yen-e2", "yen-c1a", "yen-c1", 0.6),
      edge("yen-e3", "yen-c1b", "yen-c1", 0.55),
      edge("yen-e4", "yen-c2", "yen-focal", 0.3),
      edge("yen-e5", "yen-focal", "yen-f1", 0.7),
      edge("yen-e6", "yen-f1", "yen-f1a", 0.5),
      edge("yen-e7", "yen-focal", "yen-f2", 0.5),
    ],
  },
};

const container = buildContainer();
const db = container.resolve(TOKENS.MARIA_DB);
await migrateMariaDb(db);

// 1) カテゴリを公開状態で upsert（Category は読み取りポートのみのため schema 経由で投入）。
await db
  .insert(categories)
  .values({
    id: CATEGORY.id,
    slug: CATEGORY.slug,
    name: packI18n(CATEGORY.name),
    colorToken: CATEGORY.colorToken,
    publishStatus: PublishStatus.Published,
  })
  .onDuplicateKeyUpdate({
    set: {
      name: packI18n(CATEGORY.name),
      colorToken: CATEGORY.colorToken,
      publishStatus: PublishStatus.Published,
    },
  });

// 2) Issue を編集元へ投入（save は因果マップごと upsert = 冪等。再実行で重複しない）。
const mapper = container.resolve(TOKENS.ISSUE_INPUT_MAPPER);
const issue = mapper.map(SAMPLE);
const repo = container.resolve(TOKENS.ISSUE_REPOSITORY);
await repo.save(issue);

// 3) 配信 D1 へ publish（写像は冪等）。
const publish = container.resolve(PublishIssues);
await publish.execute(issue.id);

// 4) 意見マップ（§7）: サンプルのトピックに 1 論点を紐づけ、各媒体の立場を D1 へ投影する。
//    ※ 現状は意見マップの編集元(MariaDB) authoring が未実装のため、seed が直接ドメインを組んで
//    OpinionMapPublisher で D1 に投影する（authoring は後続）。写像は冪等。
function outlet(
  id: string,
  slug: string,
  name: I18nText,
  type: MediaType,
  regionCode: RegionCode = RegionCode.International,
): Outlet {
  return new Outlet({
    id,
    slug: new Slug(slug),
    name,
    type,
    regionCode,
    status: PublishStatus.Published,
  });
}
function stance(
  id: string,
  outletId: string,
  value: number,
  oneLine: I18nText,
  url: string,
): Stance {
  const positionValue = new PositionValue(value);
  return new Stance({
    id,
    outletId,
    articleId: null,
    positionValue,
    bucket: deriveBucket(positionValue),
    oneLine,
    sourceUrl: url,
  });
}

const OUTLETS = [
  outlet(
    "outlet-wire",
    "wire-news",
    { en: "Wire News", ja: "通信社ニュース" },
    MediaType.WireService,
  ),
  outlet(
    "outlet-biz",
    "business-daily",
    { en: "Business Daily", ja: "ビジネス日報" },
    MediaType.Newspaper,
  ),
  outlet(
    "outlet-econ",
    "econ-institute",
    { en: "Econ Institute", ja: "経済研究所" },
    MediaType.Institute,
  ),
  outlet(
    "outlet-gov",
    "policy-authority",
    { en: "Policy Authority", ja: "政策当局" },
    MediaType.Authority,
  ),
  // 日系ドメスティック紙の例。国際（en）の読者には出さず、日本（ja）の読者にだけ出す
  // （国際読者に日系ローカル紙を出しても文脈が伝わらないため。リージョン出し分けの見本）。
  outlet(
    "outlet-life",
    "life-post",
    { en: "Life Post", ja: "くらし新報" },
    MediaType.Newspaper,
    RegionCode.Japan,
  ),
];

const OPINION = new OpinionMap({
  id: "opinion-yen-160",
  eventId: "yen-focal",
  axis: new OpinionAxis({
    leftPole: { en: "Correct it", ja: "是正すべき" },
    rightPole: { en: "Accept it", ja: "容認する" },
  }),
  stances: [
    stance(
      "stance-wire",
      "outlet-wire",
      -0.6,
      { en: "Intervene to defend the yen.", ja: "介入で円を守るべき。" },
      "https://example.com/wire",
    ),
    stance(
      "stance-biz",
      "outlet-biz",
      0.5,
      { en: "A weak yen aids exporters.", ja: "円安は輸出に追い風。" },
      "https://example.com/biz",
    ),
    stance(
      "stance-econ",
      "outlet-econ",
      -0.35,
      { en: "Warns of strain on households.", ja: "家計への打撃を警告。" },
      "https://example.com/econ",
    ),
    stance(
      "stance-gov",
      "outlet-gov",
      0.7,
      { en: "Markets should decide.", ja: "相場に委ねるべき。" },
      "https://example.com/gov",
    ),
    stance(
      "stance-life",
      "outlet-life",
      -0.7,
      { en: "Households are hurting.", ja: "家計の負担が重い。" },
      "https://example.com/life",
    ),
  ],
  status: PublishStatus.Published,
});

const opinionPublisher = container.resolve(D1OpinionMapPublisher);
await opinionPublisher.publish(OPINION, new Map(OUTLETS.map((o) => [o.id, o])), SAMPLE.title);

// 5) ランキング（§7）: エンゲージメント計測は未実装のため、当面は編集ピックを v_ranking_entry へ
//    投入する（reader は器を先頭にし残りを新着で埋める）。サンプルトピックを 1 位に固定。
const wrangler = container.resolve(TOKENS.WRANGLER_D1_PUBLISHER);
const d1Target = container.resolve(TOKENS.D1_TARGET);
await wrangler.apply(
  [
    buildUpsert(schema.vRankingEntry, {
      id: "rank-yen-160",
      eventId: "yen-focal",
      rank: 1,
      title: packI18n(SAMPLE.title),
      sourceName: packI18n(CATEGORY.name),
    }),
  ],
  d1Target,
);

console.log(
  `[seed] published sample issue "${SAMPLE.slug}" + opinion map "${OPINION.id}" + ranking to local D1.`,
);
process.exit(0);
