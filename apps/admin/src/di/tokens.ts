// DI トークンを 1 箇所（di 層）に全集約する。`@inject(TOKENS.HEALTH_PROBE)` の形で使う。
import type {
  AdSlotInsertMapper,
  CategoryInsertMapper,
  CausalLinkInsertMapper,
  ContestedPointMapper,
  EventInsertMapper,
  OpinionMapInsertMapper,
  OpinionStanceViewMapper,
  OutletInsertMapper,
  StanceInsertMapper,
  TopicCardMapper,
  TopicInsertMapper,
} from "@clarisse/db";
import type { D1HttpPublisher, D1Target, WranglerD1Publisher } from "@clarisse/db/node";
import type { InjectionToken } from "tsyringe";
import type { AdClickSource } from "../application/ports/adClickSource.ts";
import type { AdSlotPublisher } from "../application/ports/adSlotPublisher.ts";
import type { AdSlotRepository } from "../application/ports/adSlotRepository.ts";
import type { AiCredentialRepository } from "../application/ports/aiCredentialRepository.ts";
import type { AiSettingsRepository } from "../application/ports/aiSettingsRepository.ts";
import type { ArticleReviewerRegistry } from "../application/ports/articleReviewerRegistry.ts";
import type { CategoryRepository } from "../application/ports/categoryRepository.ts";
import type { Clock } from "../application/ports/clock.ts";
import type { EventGraphPublisher } from "../application/ports/eventGraphPublisher.ts";
import type { EventGraphRepository } from "../application/ports/eventGraphRepository.ts";
import type { GenerationJobQueue } from "../application/ports/generationJobQueue.ts";
import type { GenerationJobRepository } from "../application/ports/generationJobRepository.ts";
import type { GenerationScheduleRepository } from "../application/ports/generationScheduleRepository.ts";
import type { IdGenerator } from "../application/ports/idGenerator.ts";
import type { ImageAssetRepository } from "../application/ports/imageAssetRepository.ts";
import type { ImageGeneratorRegistry } from "../application/ports/imageGeneratorRegistry.ts";
import type { ImageStore } from "../application/ports/imageStore.ts";
import type { IssueDraftGeneratorRegistry } from "../application/ports/issueDraftGeneratorRegistry.ts";
import type { IssuePublisher } from "../application/ports/issuePublisher.ts";
import type { IssueRepository } from "../application/ports/issueRepository.ts";
import type { NotificationSettingsRepository } from "../application/ports/notificationSettingsRepository.ts";
import type { Notifier } from "../application/ports/notifier.ts";
import type { OgImageFetcher } from "../application/ports/ogImageFetcher.ts";
import type { OpinionMapDraftGeneratorRegistry } from "../application/ports/opinionMapDraftGeneratorRegistry.ts";
import type { OpinionMapPublisher } from "../application/ports/opinionMapPublisher.ts";
import type { OpinionMapRepository } from "../application/ports/opinionMapRepository.ts";
import type { OutletRepository } from "../application/ports/outletRepository.ts";
import type { PageViewSource } from "../application/ports/pageViewSource.ts";
import type { PipelineSettingsRepository } from "../application/ports/pipelineSettingsRepository.ts";
import type { RankingPublisher } from "../application/ports/rankingPublisher.ts";
import type { RegionRepository } from "../application/ports/regionRepository.ts";
import type { ScheduleRunRepository } from "../application/ports/scheduleRunRepository.ts";
import type { TrendDiscovererRegistry } from "../application/ports/trendDiscovererRegistry.ts";
import type { UrlReachabilityChecker } from "../application/ports/urlReachabilityChecker.ts";
import type { DeleteAiCredential } from "../application/usecases/aiSettings/deleteAiCredential.ts";
import type { GetAiSettings } from "../application/usecases/aiSettings/getAiSettings.ts";
import type { SaveAiCredential } from "../application/usecases/aiSettings/saveAiCredential.ts";
import type { CategoryInputMapper } from "../application/usecases/category/mapper/categoryInput.mapper.ts";
import type { LinkEventToFocal } from "../application/usecases/event/linkEventToFocal.ts";
import type { EventMapCommandMapper } from "../application/usecases/event/mapper/eventMapCommand.mapper.ts";
import type { RunGenerationJob } from "../application/usecases/generationJob/runGenerationJob.ts";
import type { IssueCommandMapper } from "../application/usecases/issue/mapper/issueCommand.mapper.ts";
import type { IssueDraftMapper } from "../application/usecases/issue/mapper/issueDraft.mapper.ts";
import type { IssueInputMapper } from "../application/usecases/issue/mapper/issueInput.mapper.ts";
import type { SetIssueHeroImage } from "../application/usecases/issue/setIssueHeroImage.ts";
import type { NotifyEvent } from "../application/usecases/notification/notifyEvent.ts";
import type { GenerateOpinionMapDraft } from "../application/usecases/opinionMap/generateOpinionMapDraft.ts";
import type { PublishOpinionMap } from "../application/usecases/opinionMap/publishOpinionMap.ts";
import type { OutletInputMapper } from "../application/usecases/outlet/mapper/outletInput.mapper.ts";
import type { RegionInputMapper } from "../application/usecases/region/mapper/regionInput.mapper.ts";
import type { TickGenerationSchedule } from "../application/usecases/schedule/tickGenerationSchedule.ts";
import type { GeneratedIssueDraftMapper } from "../infrastructure/ai/mapper/generatedIssueDraft.mapper.ts";
import type { GeneratedOpinionMapDraftMapper } from "../infrastructure/ai/mapper/generatedOpinionMapDraft.mapper.ts";
import type { OpenAiJsonSchemaMapper } from "../infrastructure/ai/mapper/openAiJsonSchema.mapper.ts";
import type { AiConfig, AnalyticsConfig } from "../infrastructure/config/types.ts";
import type { BasicAuthGuard } from "../infrastructure/crypto/basicAuthGuard.ts";
import type { SecretBox } from "../infrastructure/crypto/secretBox.ts";
import type { SharedSecretGuard } from "../infrastructure/crypto/sharedSecretGuard.ts";
import type { AdSlotProjector } from "../infrastructure/d1/adSlotProjector.ts";
import type { D1StatementSink } from "../infrastructure/d1/d1StatementSink.ts";
import type { EventGraphProjector } from "../infrastructure/d1/eventGraphProjector.ts";
import type { IssueProjector } from "../infrastructure/d1/issueProjector.ts";
import type { OpinionMapProjector } from "../infrastructure/d1/opinionMapProjector.ts";
import type { RankingProjector } from "../infrastructure/d1/rankingProjector.ts";
import type { MariaDb } from "../infrastructure/mariadb/db.ts";
import type { HealthProbe } from "../infrastructure/mariadb/healthProbe.ts";
import type { AdSlotMapper } from "../infrastructure/mariadb/mapper/adSlot.mapper.ts";
import type { AdSlotRowMapper } from "../infrastructure/mariadb/mapper/adSlotRow.mapper.ts";
import type { AiCredentialMapper } from "../infrastructure/mariadb/mapper/aiCredential.mapper.ts";
import type { AiSettingsMapper } from "../infrastructure/mariadb/mapper/aiSettings.mapper.ts";
import type { AiSettingsRowMapper } from "../infrastructure/mariadb/mapper/aiSettingsRow.mapper.ts";
import type { CategoryMapper } from "../infrastructure/mariadb/mapper/category.mapper.ts";
import type { CategoryRowMapper } from "../infrastructure/mariadb/mapper/categoryRow.mapper.ts";
import type { CausalLinkMapper } from "../infrastructure/mariadb/mapper/causalLink.mapper.ts";
import type { CausalLinkRowMapper } from "../infrastructure/mariadb/mapper/causalLinkRow.mapper.ts";
import type { DeliveryRecordMapper } from "../infrastructure/mariadb/mapper/deliveryRecord.mapper.ts";
import type { EventMapper } from "../infrastructure/mariadb/mapper/event.mapper.ts";
import type { EventRowMapper } from "../infrastructure/mariadb/mapper/eventRow.mapper.ts";
import type { GenerationJobMapper } from "../infrastructure/mariadb/mapper/generationJob.mapper.ts";
import type { GenerationJobItemMapper } from "../infrastructure/mariadb/mapper/generationJobItem.mapper.ts";
import type { GenerationJobItemRowMapper } from "../infrastructure/mariadb/mapper/generationJobItemRow.mapper.ts";
import type { GenerationJobRowMapper } from "../infrastructure/mariadb/mapper/generationJobRow.mapper.ts";
import type { GenerationScheduleMapper } from "../infrastructure/mariadb/mapper/generationSchedule.mapper.ts";
import type { GenerationScheduleRowMapper } from "../infrastructure/mariadb/mapper/generationScheduleRow.mapper.ts";
import type { ImageAssetMapper } from "../infrastructure/mariadb/mapper/imageAsset.mapper.ts";
import type { ImageAssetRowMapper } from "../infrastructure/mariadb/mapper/imageAssetRow.mapper.ts";
import type { IssueGraphMapper } from "../infrastructure/mariadb/mapper/issueGraph.mapper.ts";
import type { IssueRowMapper } from "../infrastructure/mariadb/mapper/issueRow.mapper.ts";
import type { NotificationSettingsMapper } from "../infrastructure/mariadb/mapper/notificationSettings.mapper.ts";
import type { OpinionMapMapper } from "../infrastructure/mariadb/mapper/opinionMap.mapper.ts";
import type { OpinionMapRowSetMapper } from "../infrastructure/mariadb/mapper/opinionMapRowSet.mapper.ts";
import type { OutletMapper } from "../infrastructure/mariadb/mapper/outlet.mapper.ts";
import type { OutletRowMapper } from "../infrastructure/mariadb/mapper/outletRow.mapper.ts";
import type { PipelineSettingsMapper } from "../infrastructure/mariadb/mapper/pipelineSettings.mapper.ts";
import type { RegionMapper } from "../infrastructure/mariadb/mapper/region.mapper.ts";
import type { RegionRowMapper } from "../infrastructure/mariadb/mapper/regionRow.mapper.ts";
import type { ScheduleRunMapper } from "../infrastructure/mariadb/mapper/scheduleRun.mapper.ts";

/**
 * DI トークンのレジストリ（運用系の契約も infra の値も全部ここ）。
 */
export const TOKENS = {
  HEALTH_PROBE: Symbol("HealthProbe") as InjectionToken<HealthProbe>,
  MARIA_DB: Symbol("MariaDb") as InjectionToken<MariaDb>,
  SERVER_PORT: Symbol("ServerPort") as InjectionToken<number>,
  // reader（公開ページ）の基底 URL。未設定なら null で、admin はプレビュー導線を出さない。
  READER_BASE_URL: Symbol("ReaderBaseUrl") as InjectionToken<string | null>,
  ID_GENERATOR: Symbol("IdGenerator") as InjectionToken<IdGenerator>,
  // 現在時刻の採取口。publish の最終適用日時など、非決定な時刻はすべてここ経由にする
  // （テストは fake clock を挿して決定的に検証する）。
  CLOCK: Symbol("Clock") as InjectionToken<Clock>,
  // 配信運用メタ（最終更新日時 / 最終適用日時）の行→DTO マッパー。issues と opinion_maps で共用。
  DELIVERY_RECORD_MAPPER: Symbol("DeliveryRecordMapper") as InjectionToken<DeliveryRecordMapper>,

  // AI オーサリング支援: プロバイダ別の生成器を束ねる registry・鍵の設定・各種マッパー・設定の永続化。
  // 鍵が 1 つも無い環境でも起動できるよう、registry は常に登録し「使えるプロバイダ 0 件」を返す。
  ISSUE_DRAFT_GENERATOR_REGISTRY: Symbol(
    "IssueDraftGeneratorRegistry",
  ) as InjectionToken<IssueDraftGeneratorRegistry>,
  // トレンド発見器（Web 検索）を束ねる registry。鍵が無い環境でも起動できるよう常に登録する。
  TREND_DISCOVERER_REGISTRY: Symbol(
    "TrendDiscovererRegistry",
  ) as InjectionToken<TrendDiscovererRegistry>,
  AI_CONFIG: Symbol("AiConfig") as InjectionToken<AiConfig>,
  ANALYTICS_CONFIG: Symbol("AnalyticsConfig") as InjectionToken<AnalyticsConfig>,
  GENERATED_ISSUE_DRAFT_MAPPER: Symbol(
    "GeneratedIssueDraftMapper",
  ) as InjectionToken<GeneratedIssueDraftMapper>,
  OPENAI_JSON_SCHEMA_MAPPER: Symbol(
    "OpenAiJsonSchemaMapper",
  ) as InjectionToken<OpenAiJsonSchemaMapper>,
  AI_SETTINGS_REPOSITORY: Symbol("AiSettingsRepository") as InjectionToken<AiSettingsRepository>,
  AI_SETTINGS_MAPPER: Symbol("AiSettingsMapper") as InjectionToken<AiSettingsMapper>,
  AI_SETTINGS_ROW_MAPPER: Symbol("AiSettingsRowMapper") as InjectionToken<AiSettingsRowMapper>,
  GET_AI_SETTINGS: Symbol("GetAiSettings") as InjectionToken<GetAiSettings>,

  // API キーの保管: マスタ鍵（未設定なら null）と、暗号化して DB に置くリポジトリ・マッパー・操作。
  SECRET_BOX: Symbol("SecretBox") as InjectionToken<SecretBox | null>,
  AI_CREDENTIAL_REPOSITORY: Symbol(
    "AiCredentialRepository",
  ) as InjectionToken<AiCredentialRepository>,
  AI_CREDENTIAL_MAPPER: Symbol("AiCredentialMapper") as InjectionToken<AiCredentialMapper>,
  SAVE_AI_CREDENTIAL: Symbol("SaveAiCredential") as InjectionToken<SaveAiCredential>,
  DELETE_AI_CREDENTIAL: Symbol("DeleteAiCredential") as InjectionToken<DeleteAiCredential>,

  // 通知（Webhook）: 宛先を暗号化して置くリポジトリ・行マッパー・送信口（transport）と、
  // 「購読していれば送る」判断を持つユースケース。宛先が未登録でも起動でき、送信は黙って skip される。
  NOTIFICATION_SETTINGS_REPOSITORY: Symbol(
    "NotificationSettingsRepository",
  ) as InjectionToken<NotificationSettingsRepository>,
  NOTIFICATION_SETTINGS_MAPPER: Symbol(
    "NotificationSettingsMapper",
  ) as InjectionToken<NotificationSettingsMapper>,
  NOTIFIER: Symbol("Notifier") as InjectionToken<Notifier>,
  NOTIFY_EVENT: Symbol("NotifyEvent") as InjectionToken<NotifyEvent>,

  // バックグラウンド生成（ジョブ基盤）: 状態を持つ編集元リポジトリ・行↔DTO マッパー・実行口
  // （同一プロセスで直列）・1 件実行するユースケース。ジョブ行が唯一の実行状態なので、
  // 実行口は状態を持たない（Pod 再起動後は起動時の拾い直しが整合を戻す）。
  GENERATION_JOB_REPOSITORY: Symbol(
    "GenerationJobRepository",
  ) as InjectionToken<GenerationJobRepository>,
  GENERATION_JOB_MAPPER: Symbol("GenerationJobMapper") as InjectionToken<GenerationJobMapper>,
  GENERATION_JOB_ITEM_MAPPER: Symbol(
    "GenerationJobItemMapper",
  ) as InjectionToken<GenerationJobItemMapper>,
  GENERATION_JOB_ITEM_ROW_MAPPER: Symbol(
    "GenerationJobItemRowMapper",
  ) as InjectionToken<GenerationJobItemRowMapper>,
  GENERATION_JOB_ROW_MAPPER: Symbol(
    "GenerationJobRowMapper",
  ) as InjectionToken<GenerationJobRowMapper>,
  SCHEDULE_RUN_REPOSITORY: Symbol("ScheduleRunRepository") as InjectionToken<ScheduleRunRepository>,
  SCHEDULE_RUN_MAPPER: Symbol("ScheduleRunMapper") as InjectionToken<ScheduleRunMapper>,
  IMAGE_ASSET_REPOSITORY: Symbol("ImageAssetRepository") as InjectionToken<ImageAssetRepository>,
  IMAGE_ASSET_MAPPER: Symbol("ImageAssetMapper") as InjectionToken<ImageAssetMapper>,
  IMAGE_ASSET_ROW_MAPPER: Symbol("ImageAssetRowMapper") as InjectionToken<ImageAssetRowMapper>,
  PIPELINE_SETTINGS_REPOSITORY: Symbol(
    "PipelineSettingsRepository",
  ) as InjectionToken<PipelineSettingsRepository>,
  ARTICLE_REVIEWER_REGISTRY: Symbol(
    "ArticleReviewerRegistry",
  ) as InjectionToken<ArticleReviewerRegistry>,
  PIPELINE_SETTINGS_MAPPER: Symbol(
    "PipelineSettingsMapper",
  ) as InjectionToken<PipelineSettingsMapper>,
  GENERATION_JOB_QUEUE: Symbol("GenerationJobQueue") as InjectionToken<GenerationJobQueue>,
  RUN_GENERATION_JOB: Symbol("RunGenerationJob") as InjectionToken<RunGenerationJob>,

  // 定期生成（スケジュール）: 設定 1 行の編集元リポジトリ・行↔DTO マッパーと、ティッカーに叩かれる
  // 判定ユースケース・その口を守る共有シークレット。**実行機構はジョブ基盤を流用する**ので、
  // ここに実行口は無い（積むところまでが定期生成の仕事）。
  GENERATION_SCHEDULE_REPOSITORY: Symbol(
    "GenerationScheduleRepository",
  ) as InjectionToken<GenerationScheduleRepository>,
  GENERATION_SCHEDULE_MAPPER: Symbol(
    "GenerationScheduleMapper",
  ) as InjectionToken<GenerationScheduleMapper>,
  GENERATION_SCHEDULE_ROW_MAPPER: Symbol(
    "GenerationScheduleRowMapper",
  ) as InjectionToken<GenerationScheduleRowMapper>,
  TICK_GENERATION_SCHEDULE: Symbol(
    "TickGenerationSchedule",
  ) as InjectionToken<TickGenerationSchedule>,
  SCHEDULE_TICK_GUARD: Symbol("ScheduleTickGuard") as InjectionToken<SharedSecretGuard>,
  // 管理画面（人間が使う画面）の Basic 認証。機械が叩く口は SCHEDULE_TICK_GUARD が守る。
  BASIC_AUTH_GUARD: Symbol("BasicAuthGuard") as InjectionToken<BasicAuthGuard>,

  // Issue 集約: リポジトリ（admin-only の単一ポート）と、行↔ドメインのマッパー（DI で解決）。
  ISSUE_REPOSITORY: Symbol("IssueRepository") as InjectionToken<IssueRepository>,
  EVENT_GRAPH_REPOSITORY: Symbol("EventGraphRepository") as InjectionToken<EventGraphRepository>,
  EVENT_GRAPH_PUBLISHER: Symbol("EventGraphPublisher") as InjectionToken<EventGraphPublisher>,
  EVENT_GRAPH_PROJECTOR: Symbol("EventGraphProjector") as InjectionToken<EventGraphProjector>,
  EVENT_INSERT_MAPPER: Symbol("EventInsertMapper") as InjectionToken<EventInsertMapper>,
  CAUSAL_LINK_INSERT_MAPPER: Symbol(
    "CausalLinkInsertMapper",
  ) as InjectionToken<CausalLinkInsertMapper>,
  EVENT_MAPPER: Symbol("MariaDbEventMapper") as InjectionToken<EventMapper>,
  EVENT_ROW_MAPPER: Symbol("EventRowMapper") as InjectionToken<EventRowMapper>,
  CAUSAL_LINK_MAPPER: Symbol("MariaDbCausalLinkMapper") as InjectionToken<CausalLinkMapper>,
  CAUSAL_LINK_ROW_MAPPER: Symbol("CausalLinkRowMapper") as InjectionToken<CausalLinkRowMapper>,
  ISSUE_GRAPH_MAPPER: Symbol("IssueGraphMapper") as InjectionToken<IssueGraphMapper>,
  ISSUE_ROW_MAPPER: Symbol("IssueRowMapper") as InjectionToken<IssueRowMapper>,
  ISSUE_INPUT_MAPPER: Symbol("IssueInputMapper") as InjectionToken<IssueInputMapper>,
  ISSUE_COMMAND_MAPPER: Symbol("IssueCommandMapper") as InjectionToken<IssueCommandMapper>,
  ISSUE_DRAFT_MAPPER: Symbol("IssueDraftMapper") as InjectionToken<IssueDraftMapper>,

  // 事象を中心にした編集（issue を作らない編集セッション）: 地図の view-model マッパーと、
  // イシュー編集と共有するリンク操作。
  EVENT_MAP_COMMAND_MAPPER: Symbol(
    "EventMapCommandMapper",
  ) as InjectionToken<EventMapCommandMapper>,
  LINK_EVENT_TO_FOCAL: Symbol("LinkEventToFocal") as InjectionToken<LinkEventToFocal>,

  // ヒーロー画像: 公開ストレージ（R2）へ入稿するポートと、URL を差し替えるユースケース。
  IMAGE_STORE: Symbol("ImageStore") as InjectionToken<ImageStore>,
  IMAGE_GENERATOR_REGISTRY: Symbol(
    "ImageGeneratorRegistry",
  ) as InjectionToken<ImageGeneratorRegistry>,
  SET_ISSUE_HERO_IMAGE: Symbol("SetIssueHeroImage") as InjectionToken<SetIssueHeroImage>,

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
  AD_SLOT_MAPPER: Symbol("AdSlotMapper") as InjectionToken<AdSlotMapper>,
  AD_SLOT_ROW_MAPPER: Symbol("AdSlotRowMapper") as InjectionToken<AdSlotRowMapper>,
  REGION_MAPPER: Symbol("RegionMapper") as InjectionToken<RegionMapper>,
  REGION_ROW_MAPPER: Symbol("RegionRowMapper") as InjectionToken<RegionRowMapper>,
  REGION_INPUT_MAPPER: Symbol("RegionInputMapper") as InjectionToken<RegionInputMapper>,

  // publish（編集元 → D1）: 配信ポート・投影・wrangler 実行・反映先。
  ISSUE_PUBLISHER: Symbol("IssuePublisher") as InjectionToken<IssuePublisher>,
  ISSUE_PROJECTOR: Symbol("IssueProjector") as InjectionToken<IssueProjector>,
  // 広告枠（編集元 → D1）。位置ごとに 1 行で増減しないので upsert 1 文で反映する。
  AD_SLOT_REPOSITORY: Symbol("AdSlotRepository") as InjectionToken<AdSlotRepository>,
  AD_SLOT_PUBLISHER: Symbol("AdSlotPublisher") as InjectionToken<AdSlotPublisher>,
  AD_SLOT_PROJECTOR: Symbol("AdSlotProjector") as InjectionToken<AdSlotProjector>,
  // 直販広告のクリック実績。reader が D1 に書いたものを admin が読む（唯一の原本）。
  AD_CLICK_SOURCE: Symbol("AdClickSource") as InjectionToken<AdClickSource>,
  // 計測が未設定の環境でも解決できる PageViewSource（未設定なら null）。
  PAGE_VIEW_SOURCE_OPTIONAL: Symbol(
    "PageViewSourceOptional",
  ) as InjectionToken<PageViewSource | null>,

  // ランキング（実閲覧数 → v_ranking_entry）。計測が未設定の環境では配線しない。
  RANKING_PUBLISHER: Symbol("RankingPublisher") as InjectionToken<RankingPublisher>,
  RANKING_PROJECTOR: Symbol("RankingProjector") as InjectionToken<RankingProjector>,
  PAGE_VIEW_SOURCE: Symbol("PageViewSource") as InjectionToken<PageViewSource>,
  // SQL 文列を D1 へ流す口（実行手段）。ローカルは wrangler、remote は REST API に切り替わる。
  D1_STATEMENT_SINK: Symbol("D1StatementSink") as InjectionToken<D1StatementSink>,
  WRANGLER_D1_PUBLISHER: Symbol("WranglerD1Publisher") as InjectionToken<WranglerD1Publisher>,
  D1_HTTP_PUBLISHER: Symbol("D1HttpPublisher") as InjectionToken<D1HttpPublisher>,
  D1_TARGET: Symbol("D1Target") as InjectionToken<D1Target>,

  // 投影に使う @clarisse/db マッパー（DI で解決）。
  AD_SLOT_INSERT_MAPPER: Symbol("AdSlotInsertMapper") as InjectionToken<AdSlotInsertMapper>,
  CATEGORY_INSERT_MAPPER: Symbol("CategoryInsertMapper") as InjectionToken<CategoryInsertMapper>,
  TOPIC_INSERT_MAPPER: Symbol("TopicInsertMapper") as InjectionToken<TopicInsertMapper>,
  TOPIC_CARD_MAPPER: Symbol("TopicCardMapper") as InjectionToken<TopicCardMapper>,

  // 意見マップ投影（§7）: 投影器と、それが使う @clarisse/db マッパー。
  OPINION_MAP_PROJECTOR: Symbol("OpinionMapProjector") as InjectionToken<OpinionMapProjector>,
  OG_IMAGE_FETCHER: Symbol("OgImageFetcher") as InjectionToken<OgImageFetcher>,
  URL_REACHABILITY_CHECKER: Symbol(
    "UrlReachabilityChecker",
  ) as InjectionToken<UrlReachabilityChecker>,
  OUTLET_INSERT_MAPPER: Symbol("OutletInsertMapper") as InjectionToken<OutletInsertMapper>,
  OPINION_MAP_INSERT_MAPPER: Symbol(
    "OpinionMapInsertMapper",
  ) as InjectionToken<OpinionMapInsertMapper>,
  STANCE_INSERT_MAPPER: Symbol("StanceInsertMapper") as InjectionToken<StanceInsertMapper>,
  OPINION_STANCE_VIEW_MAPPER: Symbol(
    "OpinionStanceViewMapper",
  ) as InjectionToken<OpinionStanceViewMapper>,
  CONTESTED_POINT_MAPPER: Symbol("ContestedPointMapper") as InjectionToken<ContestedPointMapper>,

  // 意見マップ オーサリング/生成（§7）: 編集元リポジトリ・行マッパー・publish ポート・AI 生成・ユースケース。
  OPINION_MAP_REPOSITORY: Symbol("OpinionMapRepository") as InjectionToken<OpinionMapRepository>,
  OPINION_MAP_MAPPER: Symbol("OpinionMapMapper") as InjectionToken<OpinionMapMapper>,
  OPINION_MAP_ROW_SET_MAPPER: Symbol(
    "OpinionMapRowSetMapper",
  ) as InjectionToken<OpinionMapRowSetMapper>,
  OPINION_MAP_PUBLISHER: Symbol("OpinionMapPublisher") as InjectionToken<OpinionMapPublisher>,
  OPINION_MAP_DRAFT_GENERATOR_REGISTRY: Symbol(
    "OpinionMapDraftGeneratorRegistry",
  ) as InjectionToken<OpinionMapDraftGeneratorRegistry>,
  GENERATED_OPINION_MAP_DRAFT_MAPPER: Symbol(
    "GeneratedOpinionMapDraftMapper",
  ) as InjectionToken<GeneratedOpinionMapDraftMapper>,
  GENERATE_OPINION_MAP_DRAFT: Symbol(
    "GenerateOpinionMapDraft",
  ) as InjectionToken<GenerateOpinionMapDraft>,
  PUBLISH_OPINION_MAP: Symbol("PublishOpinionMap") as InjectionToken<PublishOpinionMap>,
} as const;
