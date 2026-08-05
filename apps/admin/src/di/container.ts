// Composition root の配線: 設定を読み、具象アダプタと値をトークンに登録した container を返す。
// ここだけが具象（アダプタ）と env を知る。ユースケース/マッパーは @injectable なので自動解決される。
import {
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
import { D1HttpPublisher, type D1Target, WranglerD1Publisher } from "@clarisse/db/node";
import {
  type DependencyContainer,
  instanceCachingFactory,
  container as rootContainer,
} from "tsyringe";
import { DeleteAiCredential } from "../application/usecases/aiSettings/deleteAiCredential.ts";
import { GetAiSettings } from "../application/usecases/aiSettings/getAiSettings.ts";
import { SaveAiCredential } from "../application/usecases/aiSettings/saveAiCredential.ts";
import { CategoryInputMapper } from "../application/usecases/category/mapper/categoryInput.mapper.ts";
import { LinkEventToFocal } from "../application/usecases/event/linkEventToFocal.ts";
import { EventMapCommandMapper } from "../application/usecases/event/mapper/eventMapCommand.mapper.ts";
import { RunGenerationJob } from "../application/usecases/generationJob/runGenerationJob.ts";
import { IssueCommandMapper } from "../application/usecases/issue/mapper/issueCommand.mapper.ts";
import { IssueDraftMapper } from "../application/usecases/issue/mapper/issueDraft.mapper.ts";
import { IssueInputMapper } from "../application/usecases/issue/mapper/issueInput.mapper.ts";
import { SetIssueHeroImage } from "../application/usecases/issue/setIssueHeroImage.ts";
import { NotifyEvent } from "../application/usecases/notification/notifyEvent.ts";
import { GenerateOpinionMapDraft } from "../application/usecases/opinionMap/generateOpinionMapDraft.ts";
import { PublishOpinionMap } from "../application/usecases/opinionMap/publishOpinionMap.ts";
import { OutletInputMapper } from "../application/usecases/outlet/mapper/outletInput.mapper.ts";
import { RegionInputMapper } from "../application/usecases/region/mapper/regionInput.mapper.ts";
import { TickGenerationSchedule } from "../application/usecases/schedule/tickGenerationSchedule.ts";
import { AiArticleReviewerRegistry } from "../infrastructure/ai/aiArticleReviewerRegistry.ts";
import { AiGeneratorRegistry } from "../infrastructure/ai/aiGeneratorRegistry.ts";
import { AiImageGeneratorRegistry } from "../infrastructure/ai/aiImageGeneratorRegistry.ts";
import { AiOpinionMapGeneratorRegistry } from "../infrastructure/ai/aiOpinionMapGeneratorRegistry.ts";
import { AiTrendDiscovererRegistry } from "../infrastructure/ai/aiTrendDiscovererRegistry.ts";
import { GeneratedIssueDraftMapper } from "../infrastructure/ai/mapper/generatedIssueDraft.mapper.ts";
import { GeneratedOpinionMapDraftMapper } from "../infrastructure/ai/mapper/generatedOpinionMapDraft.mapper.ts";
import { OpenAiJsonSchemaMapper } from "../infrastructure/ai/mapper/openAiJsonSchema.mapper.ts";
import { CloudflareWebAnalyticsSource } from "../infrastructure/analytics/cloudflareWebAnalyticsSource.ts";
import { DEFAULT_ADMIN_BASIC_AUTH, loadConfig } from "../infrastructure/config/loadConfig.ts";
import { BasicAuthGuard } from "../infrastructure/crypto/basicAuthGuard.ts";
import { SecretBox } from "../infrastructure/crypto/secretBox.ts";
import { SharedSecretGuard } from "../infrastructure/crypto/sharedSecretGuard.ts";
import { D1AdClickSource, EmptyAdClickSource } from "../infrastructure/d1/adClickSource.ts";
import { AdSlotProjector } from "../infrastructure/d1/adSlotProjector.ts";
import { D1AdSlotPublisher } from "../infrastructure/d1/adSlotPublisher.ts";
import { EventGraphProjector } from "../infrastructure/d1/eventGraphProjector.ts";
import { D1EventGraphPublisher } from "../infrastructure/d1/eventGraphPublisher.ts";
import { HttpD1StatementSink } from "../infrastructure/d1/httpD1StatementSink.ts";
import { IssueProjector } from "../infrastructure/d1/issueProjector.ts";
import { D1IssuePublisher } from "../infrastructure/d1/issuePublisher.ts";
import { HttpOgImageFetcher } from "../infrastructure/d1/ogImageFetcher.ts";
import { OpinionMapProjector } from "../infrastructure/d1/opinionMapProjector.ts";
import { D1OpinionMapPublisher } from "../infrastructure/d1/opinionMapPublisher.ts";
import { RankingProjector } from "../infrastructure/d1/rankingProjector.ts";
import { D1RankingPublisher } from "../infrastructure/d1/rankingPublisher.ts";
import { WranglerD1StatementSink } from "../infrastructure/d1/wranglerD1StatementSink.ts";
import { HttpUrlReachabilityChecker } from "../infrastructure/http/httpUrlReachabilityChecker.ts";
import { InProcessGenerationJobQueue } from "../infrastructure/jobs/inProcessGenerationJobQueue.ts";
import { MariaDbAdSlotRepository } from "../infrastructure/mariadb/adSlotRepository.ts";
import { MariaDbAiCredentialRepository } from "../infrastructure/mariadb/aiCredentialRepository.ts";
import { MariaDbAiSettingsRepository } from "../infrastructure/mariadb/aiSettingsRepository.ts";
import { MariaDbCategoryRepository } from "../infrastructure/mariadb/categoryRepository.ts";
import { createMariaDb } from "../infrastructure/mariadb/db.ts";
import { MariaDbEventGraphRepository } from "../infrastructure/mariadb/eventGraphRepository.ts";
import { MariaDbGenerationJobRepository } from "../infrastructure/mariadb/generationJobRepository.ts";
import { MariaDbGenerationScheduleRepository } from "../infrastructure/mariadb/generationScheduleRepository.ts";
import { MariaDbHealthProbe } from "../infrastructure/mariadb/healthProbe.ts";
import { MariaDbImageAssetRepository } from "../infrastructure/mariadb/imageAssetRepository.ts";
import { MariaDbIssueRepository } from "../infrastructure/mariadb/issueRepository.ts";
import { AdSlotMapper } from "../infrastructure/mariadb/mapper/adSlot.mapper.ts";
import { AdSlotRowMapper } from "../infrastructure/mariadb/mapper/adSlotRow.mapper.ts";
import { AiCredentialMapper } from "../infrastructure/mariadb/mapper/aiCredential.mapper.ts";
import { AiSettingsMapper } from "../infrastructure/mariadb/mapper/aiSettings.mapper.ts";
import { AiSettingsRowMapper } from "../infrastructure/mariadb/mapper/aiSettingsRow.mapper.ts";
import { CategoryMapper } from "../infrastructure/mariadb/mapper/category.mapper.ts";
import { CategoryRowMapper } from "../infrastructure/mariadb/mapper/categoryRow.mapper.ts";
import { CausalLinkMapper as MariaDbCausalLinkMapper } from "../infrastructure/mariadb/mapper/causalLink.mapper.ts";
import { CausalLinkRowMapper } from "../infrastructure/mariadb/mapper/causalLinkRow.mapper.ts";
import { DeliveryRecordMapper } from "../infrastructure/mariadb/mapper/deliveryRecord.mapper.ts";
import { EventMapper as MariaDbEventMapper } from "../infrastructure/mariadb/mapper/event.mapper.ts";
import { EventRowMapper } from "../infrastructure/mariadb/mapper/eventRow.mapper.ts";
import { GenerationJobMapper } from "../infrastructure/mariadb/mapper/generationJob.mapper.ts";
import { GenerationJobItemMapper } from "../infrastructure/mariadb/mapper/generationJobItem.mapper.ts";
import { GenerationJobItemRowMapper } from "../infrastructure/mariadb/mapper/generationJobItemRow.mapper.ts";
import { GenerationJobRowMapper } from "../infrastructure/mariadb/mapper/generationJobRow.mapper.ts";
import { GenerationScheduleMapper } from "../infrastructure/mariadb/mapper/generationSchedule.mapper.ts";
import { GenerationScheduleRowMapper } from "../infrastructure/mariadb/mapper/generationScheduleRow.mapper.ts";
import { ImageAssetMapper } from "../infrastructure/mariadb/mapper/imageAsset.mapper.ts";
import { ImageAssetRowMapper } from "../infrastructure/mariadb/mapper/imageAssetRow.mapper.ts";
import { IssueGraphMapper } from "../infrastructure/mariadb/mapper/issueGraph.mapper.ts";
import { IssueRowMapper } from "../infrastructure/mariadb/mapper/issueRow.mapper.ts";
import { NotificationSettingsMapper } from "../infrastructure/mariadb/mapper/notificationSettings.mapper.ts";
import { OpinionMapMapper } from "../infrastructure/mariadb/mapper/opinionMap.mapper.ts";
import { OpinionMapRowSetMapper } from "../infrastructure/mariadb/mapper/opinionMapRowSet.mapper.ts";
import { OutletMapper } from "../infrastructure/mariadb/mapper/outlet.mapper.ts";
import { OutletRowMapper } from "../infrastructure/mariadb/mapper/outletRow.mapper.ts";
import { PipelineSettingsMapper } from "../infrastructure/mariadb/mapper/pipelineSettings.mapper.ts";
import { RegionMapper } from "../infrastructure/mariadb/mapper/region.mapper.ts";
import { RegionRowMapper } from "../infrastructure/mariadb/mapper/regionRow.mapper.ts";
import { ScheduleRunMapper } from "../infrastructure/mariadb/mapper/scheduleRun.mapper.ts";
import { MariaDbNotificationSettingsRepository } from "../infrastructure/mariadb/notificationSettingsRepository.ts";
import { MariaDbOpinionMapRepository } from "../infrastructure/mariadb/opinionMapRepository.ts";
import { MariaDbOutletRepository } from "../infrastructure/mariadb/outletRepository.ts";
import { MariaDbPipelineSettingsRepository } from "../infrastructure/mariadb/pipelineSettingsRepository.ts";
import { createPool } from "../infrastructure/mariadb/pool.ts";
import { MariaDbRegionRepository } from "../infrastructure/mariadb/regionRepository.ts";
import { MariaDbScheduleRunRepository } from "../infrastructure/mariadb/scheduleRunRepository.ts";
import { GoogleChatNotifier } from "../infrastructure/notification/googleChatNotifier.ts";
import { R2ImageStore } from "../infrastructure/r2/r2ImageStore.ts";
import { SystemClock } from "../infrastructure/time/systemClock.ts";
import { UuidIdGenerator } from "../infrastructure/uuidIdGenerator.ts";
import { TOKENS } from "./tokens.ts";

/**
 * 設定を読み込み、依存を登録した DI コンテナを構築する。
 * @returns 解決可能な子コンテナ（テストでは別途 child に fake を上書きできる）。
 */
export function buildContainer(): DependencyContainer {
  const cfg = loadConfig();
  const c = rootContainer.createChildContainer();

  // 値・ファクトリ由来（env に依存する具象）
  const pool = createPool(cfg.mariadb);
  c.register(TOKENS.MARIA_DB, { useValue: createMariaDb(pool) });
  c.register(TOKENS.SERVER_PORT, { useValue: cfg.port });
  // reader の所在（env 由来）。未設定なら null を返す＝プレビュー導線を出さない。
  // useFactory を使う（useValue: null だと tsyringe が「未登録」とみなす）。
  c.register(TOKENS.READER_BASE_URL, { useFactory: () => cfg.reader?.baseUrl ?? null });

  // publish の実行手段は環境で分ける。remote（Cloudflare 認証あり）は wrangler を使わず D1 の
  // REST API を叩く（Pod の PATH に wrangler が無くても確実に届く）。ローカルは wrangler の
  // `--local` で web の .wrangler/state（miniflare）に書く。
  if (cfg.cloudflare) {
    c.register(TOKENS.D1_HTTP_PUBLISHER, {
      useValue: new D1HttpPublisher({
        accountId: cfg.cloudflare.accountId,
        databaseId: cfg.cloudflare.databaseId,
        apiToken: cfg.cloudflare.apiToken,
      }),
    });
    c.register(TOKENS.D1_STATEMENT_SINK, { useClass: HttpD1StatementSink });
  } else {
    const d1Target: D1Target = {
      databaseName: cfg.d1.databaseName,
      mode: "local",
      cwd: cfg.d1.wranglerCwd ?? undefined,
    };
    c.register(TOKENS.D1_TARGET, { useValue: d1Target });
    c.register(TOKENS.WRANGLER_D1_PUBLISHER, { useClass: WranglerD1Publisher });
    c.register(TOKENS.D1_STATEMENT_SINK, { useClass: WranglerD1StatementSink });
  }

  // 運用系ポート → アダプタ
  c.register(TOKENS.HEALTH_PROBE, { useClass: MariaDbHealthProbe });

  // マッパー（定義側でインスタンス化せず DI で解決）
  c.register(TOKENS.ISSUE_GRAPH_MAPPER, { useClass: IssueGraphMapper });
  c.register(TOKENS.EVENT_MAPPER, { useClass: MariaDbEventMapper });
  c.register(TOKENS.EVENT_INSERT_MAPPER, { useClass: EventInsertMapper });
  c.register(TOKENS.CAUSAL_LINK_INSERT_MAPPER, { useClass: CausalLinkInsertMapper });
  c.register(TOKENS.EVENT_ROW_MAPPER, { useClass: EventRowMapper });
  c.register(TOKENS.CAUSAL_LINK_MAPPER, { useClass: MariaDbCausalLinkMapper });
  c.register(TOKENS.CAUSAL_LINK_ROW_MAPPER, { useClass: CausalLinkRowMapper });
  c.register(TOKENS.ISSUE_ROW_MAPPER, { useClass: IssueRowMapper });
  c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });
  c.register(TOKENS.ISSUE_COMMAND_MAPPER, { useClass: IssueCommandMapper });
  c.register(TOKENS.ISSUE_DRAFT_MAPPER, { useClass: IssueDraftMapper });
  c.register(TOKENS.EVENT_MAP_COMMAND_MAPPER, { useClass: EventMapCommandMapper });
  c.register(TOKENS.CATEGORY_MAPPER, { useClass: CategoryMapper });
  c.register(TOKENS.CATEGORY_ROW_MAPPER, { useClass: CategoryRowMapper });
  c.register(TOKENS.CATEGORY_INPUT_MAPPER, { useClass: CategoryInputMapper });
  c.register(TOKENS.OUTLET_MAPPER, { useClass: OutletMapper });
  c.register(TOKENS.OUTLET_ROW_MAPPER, { useClass: OutletRowMapper });
  c.register(TOKENS.OUTLET_INPUT_MAPPER, { useClass: OutletInputMapper });
  c.register(TOKENS.REGION_MAPPER, { useClass: RegionMapper });
  c.register(TOKENS.REGION_ROW_MAPPER, { useClass: RegionRowMapper });
  c.register(TOKENS.REGION_INPUT_MAPPER, { useClass: RegionInputMapper });
  c.register(TOKENS.CATEGORY_INSERT_MAPPER, { useClass: CategoryInsertMapper });
  c.register(TOKENS.TOPIC_INSERT_MAPPER, { useClass: TopicInsertMapper });
  c.register(TOKENS.TOPIC_CARD_MAPPER, { useClass: TopicCardMapper });
  // 意見マップ投影（§7）
  c.register(TOKENS.OUTLET_INSERT_MAPPER, { useClass: OutletInsertMapper });
  c.register(TOKENS.OPINION_MAP_INSERT_MAPPER, { useClass: OpinionMapInsertMapper });
  c.register(TOKENS.STANCE_INSERT_MAPPER, { useClass: StanceInsertMapper });
  c.register(TOKENS.OPINION_STANCE_VIEW_MAPPER, { useClass: OpinionStanceViewMapper });
  c.register(TOKENS.CONTESTED_POINT_MAPPER, { useClass: ContestedPointMapper });
  c.register(TOKENS.OPINION_MAP_PROJECTOR, { useClass: OpinionMapProjector });
  c.register(TOKENS.OG_IMAGE_FETCHER, { useClass: HttpOgImageFetcher });
  c.register(TOKENS.URL_REACHABILITY_CHECKER, { useClass: HttpUrlReachabilityChecker });

  // 配信運用メタ（最終更新日時 / 最終適用日時）: 行→DTO マッパーと、時刻の採取口。
  // どちらも issues / opinion_maps 双方の publish 経路が使う。
  c.register(TOKENS.DELIVERY_RECORD_MAPPER, { useClass: DeliveryRecordMapper });
  c.register(TOKENS.CLOCK, { useClass: SystemClock });

  // リポジトリ（admin-only の単一ポート）
  c.register(TOKENS.ISSUE_REPOSITORY, { useClass: MariaDbIssueRepository });
  c.register(TOKENS.EVENT_GRAPH_REPOSITORY, { useClass: MariaDbEventGraphRepository });
  // 事象へのリンク張りは issue 編集と事象中心の編集で共有する（イシュー側は焦点を解決して委譲）。
  c.register(TOKENS.LINK_EVENT_TO_FOCAL, { useClass: LinkEventToFocal });
  c.register(TOKENS.EVENT_GRAPH_PUBLISHER, { useClass: D1EventGraphPublisher });
  c.register(TOKENS.EVENT_GRAPH_PROJECTOR, { useClass: EventGraphProjector });
  c.register(TOKENS.CATEGORY_REPOSITORY, { useClass: MariaDbCategoryRepository });
  c.register(TOKENS.OUTLET_REPOSITORY, { useClass: MariaDbOutletRepository });
  c.register(TOKENS.REGION_REPOSITORY, { useClass: MariaDbRegionRepository });

  // publish（編集元 → D1）。実行手段（D1_STATEMENT_SINK）は上で環境ごとに配線済み。
  c.register(TOKENS.ISSUE_PROJECTOR, { useClass: IssueProjector });
  c.register(TOKENS.ISSUE_PUBLISHER, { useClass: D1IssuePublisher });

  // 広告枠。編集元(MariaDB) に保存し、そのまま D1 へ配信する（下書き状態を持たない設定）。
  c.register(TOKENS.AD_SLOT_MAPPER, { useClass: AdSlotMapper });
  c.register(TOKENS.AD_SLOT_ROW_MAPPER, { useClass: AdSlotRowMapper });
  c.register(TOKENS.AD_SLOT_INSERT_MAPPER, { useClass: AdSlotInsertMapper });
  c.register(TOKENS.AD_SLOT_REPOSITORY, { useClass: MariaDbAdSlotRepository });
  c.register(TOKENS.AD_SLOT_PROJECTOR, { useClass: AdSlotProjector });
  c.register(TOKENS.AD_SLOT_PUBLISHER, { useClass: D1AdSlotPublisher });
  // クリック実績の読み取りは D1 の REST API を使う。ローカル（wrangler publish）には読み取り
  // 経路が無いので、その環境では 0 件を返す実装に差し替える（画面は落とさない）。
  c.register(TOKENS.AD_CLICK_SOURCE, {
    useFactory: (container) =>
      cfg.cloudflare ? container.resolve(D1AdClickSource) : new EmptyAdClickSource(),
  });
  // 計測が未設定でも実績画面は出す（PV だけ「未計測」になる）。
  c.register(TOKENS.PAGE_VIEW_SOURCE_OPTIONAL, {
    useFactory: (container) => (cfg.analytics ? container.resolve(TOKENS.PAGE_VIEW_SOURCE) : null),
  });

  // ランキングを実閲覧数で作る経路。**計測（Web Analytics）が設定されている環境でだけ配線する**
  // ——未設定なら RefreshRanking を解決した時点で落ちるので、呼び出し側は cfg.analytics を見て
  // 導線ごと出さない（「設定していないだけ」で例外を投げない）。
  if (cfg.analytics) {
    c.register(TOKENS.ANALYTICS_CONFIG, { useValue: cfg.analytics });
    c.register(TOKENS.PAGE_VIEW_SOURCE, { useClass: CloudflareWebAnalyticsSource });
    c.register(TOKENS.RANKING_PROJECTOR, { useClass: RankingProjector });
    c.register(TOKENS.RANKING_PUBLISHER, { useClass: D1RankingPublisher });
  }

  // ヒーロー画像: R2 設定が無ければ canStore()=false（画面に「未設定」）。usecase は常に登録。
  c.register(TOKENS.IMAGE_STORE, { useValue: new R2ImageStore(cfg.r2) });
  // 画像生成は記事生成と別プロバイダ（OpenAI）の鍵を使う。鍵は他の AI 機能と同じく
  // DB（設定画面）優先・env フォールバックで**実行時に**引く（registry が解決する）。
  c.register(TOKENS.IMAGE_GENERATOR_REGISTRY, { useClass: AiImageGeneratorRegistry });
  c.register(TOKENS.SET_ISSUE_HERO_IMAGE, { useClass: SetIssueHeroImage });

  // AI オーサリング支援。registry は常に登録し、鍵が入っているプロバイダだけを内部で組み立てる
  // （「使えるプロバイダ 0 件」を interface 側が見て導線を出さない）。
  c.register(TOKENS.ID_GENERATOR, { useClass: UuidIdGenerator });
  c.register(TOKENS.AI_CONFIG, { useValue: cfg.ai });
  c.register(TOKENS.GENERATED_ISSUE_DRAFT_MAPPER, { useClass: GeneratedIssueDraftMapper });
  c.register(TOKENS.OPENAI_JSON_SCHEMA_MAPPER, { useClass: OpenAiJsonSchemaMapper });
  c.register(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY, { useClass: AiGeneratorRegistry });
  c.register(TOKENS.TREND_DISCOVERER_REGISTRY, { useClass: AiTrendDiscovererRegistry });
  c.register(TOKENS.AI_SETTINGS_MAPPER, { useClass: AiSettingsMapper });
  c.register(TOKENS.AI_SETTINGS_ROW_MAPPER, { useClass: AiSettingsRowMapper });
  c.register(TOKENS.AI_SETTINGS_REPOSITORY, { useClass: MariaDbAiSettingsRepository });
  c.register(TOKENS.GET_AI_SETTINGS, { useClass: GetAiSettings });

  // API キーの保管。マスタ鍵が無い環境でも起動はでき、画面には「登録できない」と出る（平文保存はしない）。
  // useFactory を使う（useValue: null だと tsyringe が「未登録」とみなし、null を注入する側で
  // TypeInfo エラーになる）。マスタ鍵が無い環境でも起動できるよう、ここは null を返せる形にする。
  c.register(TOKENS.SECRET_BOX, {
    useFactory: () => (cfg.secret.masterKey ? new SecretBox(cfg.secret.masterKey) : null),
  });
  c.register(TOKENS.AI_CREDENTIAL_MAPPER, { useClass: AiCredentialMapper });
  c.register(TOKENS.AI_CREDENTIAL_REPOSITORY, { useClass: MariaDbAiCredentialRepository });
  c.register(TOKENS.SAVE_AI_CREDENTIAL, { useClass: SaveAiCredential });
  c.register(TOKENS.DELETE_AI_CREDENTIAL, { useClass: DeleteAiCredential });

  // 通知（Webhook）。宛先は SECRET_BOX で封緘して DB に置く（マスタ鍵が無ければ画面から登録できない）。
  // 送信口は Google Chat 実装。NotifyEvent は購読していなければ黙って何もしないので、宛先未登録でも
  // 生成ユースケースはそのまま動く。
  c.register(TOKENS.NOTIFICATION_SETTINGS_MAPPER, { useClass: NotificationSettingsMapper });
  c.register(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY, {
    useClass: MariaDbNotificationSettingsRepository,
  });
  c.register(TOKENS.NOTIFIER, { useClass: GoogleChatNotifier });
  c.register(TOKENS.NOTIFY_EVENT, { useClass: NotifyEvent });

  // 意見マップ オーサリング/生成（§7）: 編集元リポジトリ・行マッパー・publish・AI 生成・ユースケース。
  c.register(TOKENS.OPINION_MAP_MAPPER, { useClass: OpinionMapMapper });
  c.register(TOKENS.OPINION_MAP_ROW_SET_MAPPER, { useClass: OpinionMapRowSetMapper });
  c.register(TOKENS.OPINION_MAP_REPOSITORY, { useClass: MariaDbOpinionMapRepository });
  c.register(TOKENS.OPINION_MAP_PUBLISHER, { useClass: D1OpinionMapPublisher });
  c.register(TOKENS.GENERATED_OPINION_MAP_DRAFT_MAPPER, {
    useClass: GeneratedOpinionMapDraftMapper,
  });
  c.register(TOKENS.OPINION_MAP_DRAFT_GENERATOR_REGISTRY, {
    useClass: AiOpinionMapGeneratorRegistry,
  });
  c.register(TOKENS.GENERATE_OPINION_MAP_DRAFT, { useClass: GenerateOpinionMapDraft });
  c.register(TOKENS.PUBLISH_OPINION_MAP, { useClass: PublishOpinionMap });

  // バックグラウンド生成（ジョブ基盤）。実行口は同一プロセスで直列に走らせるだけの薄い実装で、
  // 状態はすべて generation_jobs 行が持つ（Pod が落ちても起動時に拾い直せる）。
  // 実行口は singleton にする（待ち行列＝Promise の鎖をインスタンス間で分けない）。
  c.register(TOKENS.GENERATION_JOB_MAPPER, { useClass: GenerationJobMapper });
  c.register(TOKENS.GENERATION_JOB_ROW_MAPPER, { useClass: GenerationJobRowMapper });
  c.register(TOKENS.GENERATION_JOB_ITEM_MAPPER, { useClass: GenerationJobItemMapper });
  c.register(TOKENS.PIPELINE_SETTINGS_MAPPER, { useClass: PipelineSettingsMapper });
  c.register(TOKENS.IMAGE_ASSET_MAPPER, { useClass: ImageAssetMapper });
  c.register(TOKENS.IMAGE_ASSET_ROW_MAPPER, { useClass: ImageAssetRowMapper });
  c.register(TOKENS.IMAGE_ASSET_REPOSITORY, { useClass: MariaDbImageAssetRepository });
  c.register(TOKENS.SCHEDULE_RUN_MAPPER, { useClass: ScheduleRunMapper });
  c.register(TOKENS.SCHEDULE_RUN_REPOSITORY, { useClass: MariaDbScheduleRunRepository });
  c.register(TOKENS.PIPELINE_SETTINGS_REPOSITORY, {
    useClass: MariaDbPipelineSettingsRepository,
  });
  c.register(TOKENS.ARTICLE_REVIEWER_REGISTRY, { useClass: AiArticleReviewerRegistry });
  c.register(TOKENS.GENERATION_JOB_ITEM_ROW_MAPPER, { useClass: GenerationJobItemRowMapper });
  c.register(TOKENS.GENERATION_JOB_REPOSITORY, { useClass: MariaDbGenerationJobRepository });
  c.register(TOKENS.RUN_GENERATION_JOB, { useClass: RunGenerationJob });
  // ジョブは次のジョブを積む（抽出 → 生成 → 審査）ため、実行器と待ち行列は相互に必要になる。
  // 待ち行列には**実行器を解決する関数**を渡し、構築時の循環を避ける（解決は enqueue の時点）。
  // **singleton を保つ**（`instanceCachingFactory`）。待ち行列は自分の tail で直列化するので、
  // インスタンスが分かれると並列に走ってしまう。
  c.register(TOKENS.GENERATION_JOB_QUEUE, {
    useFactory: instanceCachingFactory(
      (dep) => new InProcessGenerationJobQueue(() => dep.resolve(TOKENS.RUN_GENERATION_JOB)),
    ),
  });

  // 定期生成（スケジュール）。実行機構は上のジョブ基盤をそのまま使う（ここは設定の保管と
  // 「いま起こすべきか」の判定だけ）。起動口の共有シークレットは env 由来で、未設定なら口は閉じる。
  c.register(TOKENS.GENERATION_SCHEDULE_MAPPER, { useClass: GenerationScheduleMapper });
  c.register(TOKENS.GENERATION_SCHEDULE_ROW_MAPPER, { useClass: GenerationScheduleRowMapper });
  c.register(TOKENS.GENERATION_SCHEDULE_REPOSITORY, {
    useClass: MariaDbGenerationScheduleRepository,
  });
  c.register(TOKENS.TICK_GENERATION_SCHEDULE, { useClass: TickGenerationSchedule });
  c.register(TOKENS.BASIC_AUTH_GUARD, {
    useFactory: () => new BasicAuthGuard(cfg.basicAuth.credentials),
  });
  if (cfg.basicAuth.credentials === null) {
    // 空文字を明示したときだけここに来る（ローカルの逃げ道）。気づかず公開し続けないよう言う。
    console.warn("[admin] BASIC_AUTH が空です。管理画面に認証が掛かっていません。");
  } else if (cfg.basicAuth.credentials === DEFAULT_ADMIN_BASIC_AUTH) {
    // 既定値はリポジトリに書いてある。LAN 内前提なので既定のままでもよいが、状態は見えるようにする。
    console.warn(
      "[admin] BASIC_AUTH が既定値（リポジトリ記載）のままです。LAN 外へ出すなら必ず変えてください。",
    );
  }

  c.register(TOKENS.SCHEDULE_TICK_GUARD, {
    useValue: new SharedSecretGuard(cfg.schedule.tickToken),
  });

  return c;
}
