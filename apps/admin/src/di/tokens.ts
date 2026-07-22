// DI トークンを 1 箇所（di 層）に全集約する。`@inject(TOKENS.HEALTH_PROBE)` の形で使う。
import type {
  CategoryInsertMapper,
  CausalEdgeInsertMapper,
  CausalNodeInsertMapper,
  ContestedPointMapper,
  OpinionMapInsertMapper,
  OpinionStanceViewMapper,
  OutletInsertMapper,
  StanceInsertMapper,
  TopicCardMapper,
  TopicInsertMapper,
} from "@clarisse/db";
import type { D1Target, WranglerD1Publisher } from "@clarisse/db/node";
import type { InjectionToken } from "tsyringe";
import type { CategoryRepository } from "../application/ports/categoryRepository.ts";
import type { IdGenerator } from "../application/ports/idGenerator.ts";
import type { IssueDraftGenerator } from "../application/ports/issueDraftGenerator.ts";
import type { IssuePublisher } from "../application/ports/issuePublisher.ts";
import type { IssueRepository } from "../application/ports/issueRepository.ts";
import type { OutletRepository } from "../application/ports/outletRepository.ts";
import type { RegionRepository } from "../application/ports/regionRepository.ts";
import type { CategoryInputMapper } from "../application/usecases/category/mapper/categoryInput.mapper.ts";
import type { IssueCommandMapper } from "../application/usecases/issue/mapper/issueCommand.mapper.ts";
import type { IssueDraftMapper } from "../application/usecases/issue/mapper/issueDraft.mapper.ts";
import type { IssueInputMapper } from "../application/usecases/issue/mapper/issueInput.mapper.ts";
import type { OutletInputMapper } from "../application/usecases/outlet/mapper/outletInput.mapper.ts";
import type { RegionInputMapper } from "../application/usecases/region/mapper/regionInput.mapper.ts";
import type { GeneratedIssueDraftMapper } from "../infrastructure/anthropic/mapper/generatedIssueDraft.mapper.ts";
import type { AnthropicConfig } from "../infrastructure/config/types.ts";
import type { IssueProjector } from "../infrastructure/d1/issueProjector.ts";
import type { OpinionMapProjector } from "../infrastructure/d1/opinionMapProjector.ts";
import type { MariaDb } from "../infrastructure/mariadb/db.ts";
import type { HealthProbe } from "../infrastructure/mariadb/healthProbe.ts";
import type { CategoryMapper } from "../infrastructure/mariadb/mapper/category.mapper.ts";
import type { CategoryRowMapper } from "../infrastructure/mariadb/mapper/categoryRow.mapper.ts";
import type { IssueMapper } from "../infrastructure/mariadb/mapper/issue.mapper.ts";
import type { IssueRowSetMapper } from "../infrastructure/mariadb/mapper/issueRowSet.mapper.ts";
import type { OutletMapper } from "../infrastructure/mariadb/mapper/outlet.mapper.ts";
import type { OutletRowMapper } from "../infrastructure/mariadb/mapper/outletRow.mapper.ts";
import type { RegionMapper } from "../infrastructure/mariadb/mapper/region.mapper.ts";
import type { RegionRowMapper } from "../infrastructure/mariadb/mapper/regionRow.mapper.ts";

/**
 * DI トークンのレジストリ（運用系の契約も infra の値も全部ここ）。
 */
export const TOKENS = {
  HEALTH_PROBE: Symbol("HealthProbe") as InjectionToken<HealthProbe>,
  MARIA_DB: Symbol("MariaDb") as InjectionToken<MariaDb>,
  SERVER_PORT: Symbol("ServerPort") as InjectionToken<number>,
  ID_GENERATOR: Symbol("IdGenerator") as InjectionToken<IdGenerator>,

  // AI オーサリング支援（Claude API）: 生成ポート・設定値・出力→下書きのマッパー。
  // ANTHROPIC_API_KEY 未設定の環境では登録しない（導線ごと出さない）。
  ISSUE_DRAFT_GENERATOR: Symbol("IssueDraftGenerator") as InjectionToken<IssueDraftGenerator>,
  ANTHROPIC_CONFIG: Symbol("AnthropicConfig") as InjectionToken<AnthropicConfig>,
  GENERATED_ISSUE_DRAFT_MAPPER: Symbol(
    "GeneratedIssueDraftMapper",
  ) as InjectionToken<GeneratedIssueDraftMapper>,

  // Issue 集約: リポジトリ（admin-only の単一ポート）と、行↔ドメインのマッパー（DI で解決）。
  ISSUE_REPOSITORY: Symbol("IssueRepository") as InjectionToken<IssueRepository>,
  ISSUE_MAPPER: Symbol("IssueMapper") as InjectionToken<IssueMapper>,
  ISSUE_ROW_SET_MAPPER: Symbol("IssueRowSetMapper") as InjectionToken<IssueRowSetMapper>,
  ISSUE_INPUT_MAPPER: Symbol("IssueInputMapper") as InjectionToken<IssueInputMapper>,
  ISSUE_COMMAND_MAPPER: Symbol("IssueCommandMapper") as InjectionToken<IssueCommandMapper>,
  ISSUE_DRAFT_MAPPER: Symbol("IssueDraftMapper") as InjectionToken<IssueDraftMapper>,

  // 共有マスタ Category（記事カテゴリ）: CRUD リポジトリと、行↔ドメイン・コマンド→ドメインのマッパー。
  CATEGORY_REPOSITORY: Symbol("CategoryRepository") as InjectionToken<CategoryRepository>,
  CATEGORY_MAPPER: Symbol("CategoryMapper") as InjectionToken<CategoryMapper>,
  CATEGORY_ROW_MAPPER: Symbol("CategoryRowMapper") as InjectionToken<CategoryRowMapper>,
  CATEGORY_INPUT_MAPPER: Symbol("CategoryInputMapper") as InjectionToken<CategoryInputMapper>,

  // 共有マスタ Outlet（媒体）: CRUD リポジトリと、行↔ドメイン・コマンド→ドメインのマッパー。
  OUTLET_REPOSITORY: Symbol("OutletRepository") as InjectionToken<OutletRepository>,
  OUTLET_MAPPER: Symbol("OutletMapper") as InjectionToken<OutletMapper>,
  OUTLET_ROW_MAPPER: Symbol("OutletRowMapper") as InjectionToken<OutletRowMapper>,
  OUTLET_INPUT_MAPPER: Symbol("OutletInputMapper") as InjectionToken<OutletInputMapper>,

  // 共有マスタ Region（配信国/地域）: CRUD リポジトリと、行↔ドメイン・コマンド→ドメインのマッパー。
  REGION_REPOSITORY: Symbol("RegionRepository") as InjectionToken<RegionRepository>,
  REGION_MAPPER: Symbol("RegionMapper") as InjectionToken<RegionMapper>,
  REGION_ROW_MAPPER: Symbol("RegionRowMapper") as InjectionToken<RegionRowMapper>,
  REGION_INPUT_MAPPER: Symbol("RegionInputMapper") as InjectionToken<RegionInputMapper>,

  // publish（編集元 → D1）: 配信ポート・投影・wrangler 実行・反映先。
  ISSUE_PUBLISHER: Symbol("IssuePublisher") as InjectionToken<IssuePublisher>,
  ISSUE_PROJECTOR: Symbol("IssueProjector") as InjectionToken<IssueProjector>,
  WRANGLER_D1_PUBLISHER: Symbol("WranglerD1Publisher") as InjectionToken<WranglerD1Publisher>,
  D1_TARGET: Symbol("D1Target") as InjectionToken<D1Target>,

  // 投影に使う @clarisse/db マッパー（DI で解決）。
  CATEGORY_INSERT_MAPPER: Symbol("CategoryInsertMapper") as InjectionToken<CategoryInsertMapper>,
  TOPIC_INSERT_MAPPER: Symbol("TopicInsertMapper") as InjectionToken<TopicInsertMapper>,
  CAUSAL_NODE_INSERT_MAPPER: Symbol(
    "CausalNodeInsertMapper",
  ) as InjectionToken<CausalNodeInsertMapper>,
  CAUSAL_EDGE_INSERT_MAPPER: Symbol(
    "CausalEdgeInsertMapper",
  ) as InjectionToken<CausalEdgeInsertMapper>,
  TOPIC_CARD_MAPPER: Symbol("TopicCardMapper") as InjectionToken<TopicCardMapper>,

  // 意見マップ投影（§7）: 投影器と、それが使う @clarisse/db マッパー。
  OPINION_MAP_PROJECTOR: Symbol("OpinionMapProjector") as InjectionToken<OpinionMapProjector>,
  OUTLET_INSERT_MAPPER: Symbol("OutletInsertMapper") as InjectionToken<OutletInsertMapper>,
  OPINION_MAP_INSERT_MAPPER: Symbol(
    "OpinionMapInsertMapper",
  ) as InjectionToken<OpinionMapInsertMapper>,
  STANCE_INSERT_MAPPER: Symbol("StanceInsertMapper") as InjectionToken<StanceInsertMapper>,
  OPINION_STANCE_VIEW_MAPPER: Symbol(
    "OpinionStanceViewMapper",
  ) as InjectionToken<OpinionStanceViewMapper>,
  CONTESTED_POINT_MAPPER: Symbol("ContestedPointMapper") as InjectionToken<ContestedPointMapper>,
} as const;
