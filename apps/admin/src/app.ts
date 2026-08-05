// Composition root — DI コンテナを組み、migration を適用してから Hono アプリを配線する唯一の場所。
// ランタイム非依存（serve しない）: dev は @hono/vite-dev-server が、prod は main.ts が配信する。
import "reflect-metadata";
import type { Hono } from "hono";
import type { DependencyContainer } from "tsyringe";
import { GetAdSlotStats } from "./application/usecases/adSlot/getAdSlotStats.ts";
import { GetAdSlots } from "./application/usecases/adSlot/getAdSlots.ts";
import { UpdateAdSlot } from "./application/usecases/adSlot/updateAdSlot.ts";
import { DeleteAiCredential } from "./application/usecases/aiSettings/deleteAiCredential.ts";
import { GetAiSettings } from "./application/usecases/aiSettings/getAiSettings.ts";
import { SaveAiCredential } from "./application/usecases/aiSettings/saveAiCredential.ts";
import { UpdateAiSettings } from "./application/usecases/aiSettings/updateAiSettings.ts";
import { CreateCategory } from "./application/usecases/category/createCategory.ts";
import { GetCategories } from "./application/usecases/category/getCategories.ts";
import { GetCategory } from "./application/usecases/category/getCategory.ts";
import { UpdateCategory } from "./application/usecases/category/updateCategory.ts";
import { GetIssueDeliveryStatus } from "./application/usecases/delivery/getIssueDeliveryStatus.ts";
import { GetIssueDeliveryStatuses } from "./application/usecases/delivery/getIssueDeliveryStatuses.ts";
import { GetOpinionMapDeliveryStatus } from "./application/usecases/delivery/getOpinionMapDeliveryStatus.ts";
import { DeleteEventLink } from "./application/usecases/event/deleteEventLink.ts";
import { DeleteEventNode } from "./application/usecases/event/deleteEventNode.ts";
import { ExpandEventMap } from "./application/usecases/event/expandEventMap.ts";
import { ExtractIssueFromEvent } from "./application/usecases/event/extractIssueFromEvent.ts";
import { GetEventMap } from "./application/usecases/event/getEventMap.ts";
import { GetIssuesFocusedOnEvent } from "./application/usecases/event/getIssuesFocusedOnEvent.ts";
import { SaveEventLink } from "./application/usecases/event/saveEventLink.ts";
import { SaveEventNode } from "./application/usecases/event/saveEventNode.ts";
import { CancelGenerationJob } from "./application/usecases/generationJob/cancelGenerationJob.ts";
import { EnqueueGenerationJob } from "./application/usecases/generationJob/enqueueGenerationJob.ts";
import { GetGenerationJobDetail } from "./application/usecases/generationJob/getGenerationJobDetail.ts";
import { GetGenerationJobs } from "./application/usecases/generationJob/getGenerationJobs.ts";
import { RecoverInterruptedGenerationJobs } from "./application/usecases/generationJob/recoverInterruptedGenerationJobs.ts";
import { CreateIssueDraft } from "./application/usecases/issue/createIssueDraft.ts";
import { DeleteCausalEdge } from "./application/usecases/issue/deleteCausalEdge.ts";
import { DeleteCausalNode } from "./application/usecases/issue/deleteCausalNode.ts";
import { DeleteIssue } from "./application/usecases/issue/deleteIssue.ts";
import { DiscoverTrends } from "./application/usecases/issue/discoverTrends.ts";
import { ExpandEvent } from "./application/usecases/issue/expandEvent.ts";
import { GenerateIssueDraft } from "./application/usecases/issue/generateIssueDraft.ts";
import { GenerateIssueDrafts } from "./application/usecases/issue/generateIssueDrafts.ts";
import { GenerateIssueHeroImage } from "./application/usecases/issue/generateIssueHeroImage.ts";
import { GetHeroImages } from "./application/usecases/issue/getHeroImages.ts";
import { GetIssue } from "./application/usecases/issue/getIssue.ts";
import { GetIssues } from "./application/usecases/issue/getIssues.ts";
import { LinkExistingEvent } from "./application/usecases/issue/linkExistingEvent.ts";
import { PublishIssueNow } from "./application/usecases/issue/publishIssueNow.ts";
import { PublishIssues } from "./application/usecases/issue/publishIssues.ts";
import { RepublishIssues } from "./application/usecases/issue/republishIssues.ts";
import { SaveCausalEdge } from "./application/usecases/issue/saveCausalEdge.ts";
import { SaveCausalNode } from "./application/usecases/issue/saveCausalNode.ts";
import { SearchEvents } from "./application/usecases/issue/searchEvents.ts";
import { SearchIssues } from "./application/usecases/issue/searchIssues.ts";
import { SetIssueHeroImage } from "./application/usecases/issue/setIssueHeroImage.ts";
import { SetIssueHeroImageProvenance } from "./application/usecases/issue/setIssueHeroImageProvenance.ts";
import { UnpublishIssue } from "./application/usecases/issue/unpublishIssue.ts";
import { UpdateIssueMeta } from "./application/usecases/issue/updateIssueMeta.ts";
import { DeleteNotificationWebhook } from "./application/usecases/notification/deleteNotificationWebhook.ts";
import { GetNotificationSettings } from "./application/usecases/notification/getNotificationSettings.ts";
import { SaveNotificationWebhook } from "./application/usecases/notification/saveNotificationWebhook.ts";
import { SendTestNotification } from "./application/usecases/notification/sendTestNotification.ts";
import { UpdateNotificationSubscription } from "./application/usecases/notification/updateNotificationSubscription.ts";
import { DeleteOpinionMap } from "./application/usecases/opinionMap/deleteOpinionMap.ts";
import { GenerateOpinionMapDraft } from "./application/usecases/opinionMap/generateOpinionMapDraft.ts";
import { GetOpinionMap } from "./application/usecases/opinionMap/getOpinionMap.ts";
import { GetOpinionMaps } from "./application/usecases/opinionMap/getOpinionMaps.ts";
import { PublishOpinionMap } from "./application/usecases/opinionMap/publishOpinionMap.ts";
import { UpdateOpinionMap } from "./application/usecases/opinionMap/updateOpinionMap.ts";
import { CreateOutlet } from "./application/usecases/outlet/createOutlet.ts";
import { GetOutlet } from "./application/usecases/outlet/getOutlet.ts";
import { GetOutlets } from "./application/usecases/outlet/getOutlets.ts";
import { UpdateOutlet } from "./application/usecases/outlet/updateOutlet.ts";
import { GetPipelineSettings } from "./application/usecases/pipeline/getPipelineSettings.ts";
import { UpdatePipelineSettings } from "./application/usecases/pipeline/updatePipelineSettings.ts";
import { RefreshRanking } from "./application/usecases/ranking/refreshRanking.ts";
import { CreateRegion } from "./application/usecases/region/createRegion.ts";
import { GetRegion } from "./application/usecases/region/getRegion.ts";
import { GetRegions } from "./application/usecases/region/getRegions.ts";
import { UpdateRegion } from "./application/usecases/region/updateRegion.ts";
import { GetGenerationSchedule } from "./application/usecases/schedule/getGenerationSchedule.ts";
import { GetScheduleRuns } from "./application/usecases/schedule/getScheduleRuns.ts";
import { UpdateGenerationSchedule } from "./application/usecases/schedule/updateGenerationSchedule.ts";
import { buildContainer } from "./di/container.ts";
import { TOKENS } from "./di/tokens.ts";
import { migrateMariaDb } from "./infrastructure/mariadb/db.ts";
import { createServer } from "./interface/http/server.ts";

// dev（@hono/vite-dev-server）はビュー変更のたびに entry を再評価する。コンテナ（＝DB pool）と
// migration は重い＆副作用なので globalThis に一度だけ載せ、再評価では使い回して pool 増殖を防ぐ。
// prod（vite build）では一度しか評価されないので実質ただのモジュールシングルトン。
interface AdminBootstrap {
  container?: DependencyContainer;
  migrated?: Promise<void>;
  jobsRecovered?: Promise<void>;
}
const globalScope = globalThis as unknown as { __clarisseAdmin?: AdminBootstrap };
if (!globalScope.__clarisseAdmin) {
  globalScope.__clarisseAdmin = {};
}
const bootstrap = globalScope.__clarisseAdmin;

if (!bootstrap.container) {
  bootstrap.container = buildContainer();
}
const c = bootstrap.container;

// 起動時に編集元(MariaDB) の migration を自動適用してから配線する（トップレベル await で完了を待つ）。
if (!bootstrap.migrated) {
  bootstrap.migrated = migrateMariaDb(c.resolve(TOKENS.MARIA_DB));
}
await bootstrap.migrated;

// バックグラウンド生成ジョブは同一プロセス内で走るので、Pod が落ちると `running` の行が宙に浮く。
// migration の直後に 1 度だけ拾い直す（`running` は失敗として記録し直し、`queued` は積み直す）。
// dev の再評価で二重に走らせないよう、こちらも globalThis に載せる。
if (!bootstrap.jobsRecovered) {
  bootstrap.jobsRecovered = c
    .resolve(RecoverInterruptedGenerationJobs)
    .execute()
    .then(({ interrupted, requeued }) => {
      if (interrupted > 0 || requeued > 0) {
        console.log(
          `[jobs] 起動時の拾い直し: 中断扱い ${interrupted} 件 / 積み直し ${requeued} 件`,
        );
      }
    })
    .catch((error: unknown) => {
      // 拾い直しに失敗しても admin は起動させる（readiness を落とさない）。
      const reason = error instanceof Error ? error.message : String(error);
      console.error("[jobs] 起動時の拾い直しに失敗しました:", reason);
    });
}
await bootstrap.jobsRecovered;

/** HTTP サーバのポート（config 由来）。main.ts（Node 配信）が listen に使う。 */
export const port: number = c.resolve(TOKENS.SERVER_PORT);

/** 配線済みの Hono アプリ。dev-server の entry ＆ main.ts の配信対象。 */
const app: Hono = createServer({
  health: c.resolve(TOKENS.HEALTH_PROBE),
  basicAuthGuard: c.resolve(TOKENS.BASIC_AUTH_GUARD),
  ads: {
    getAdSlots: c.resolve(GetAdSlots),
    updateAdSlot: c.resolve(UpdateAdSlot),
    getAdSlotStats: c.resolve(GetAdSlotStats),
  },
  analytics: {
    // 未設定でも解決できるよう、登録の有無を見てから引く（container は設定があるときだけ登録する）。
    analytics: c.isRegistered(TOKENS.ANALYTICS_CONFIG) ? c.resolve(TOKENS.ANALYTICS_CONFIG) : null,
    readerBaseUrl: c.resolve(TOKENS.READER_BASE_URL),
  },
  home: {
    health: c.resolve(TOKENS.HEALTH_PROBE),
    getIssues: c.resolve(GetIssues),
    getCategories: c.resolve(GetCategories),
    getOutlets: c.resolve(GetOutlets),
    getRegions: c.resolve(GetRegions),
  },
  issues: {
    searchIssues: c.resolve(SearchIssues),
    getIssue: c.resolve(GetIssue),
    commandMapper: c.resolve(TOKENS.ISSUE_COMMAND_MAPPER),
    getCategories: c.resolve(GetCategories),
    getRegions: c.resolve(GetRegions),
    createIssueDraft: c.resolve(CreateIssueDraft),
    updateIssueMeta: c.resolve(UpdateIssueMeta),
    saveCausalNode: c.resolve(SaveCausalNode),
    searchEvents: c.resolve(SearchEvents),
    linkExistingEvent: c.resolve(LinkExistingEvent),
    expandEvent: c.resolve(ExpandEvent),
    deleteCausalNode: c.resolve(DeleteCausalNode),
    saveCausalEdge: c.resolve(SaveCausalEdge),
    deleteCausalEdge: c.resolve(DeleteCausalEdge),
    publishIssues: c.resolve(PublishIssues),
    publishIssueNow: c.resolve(PublishIssueNow),
    unpublishIssue: c.resolve(UnpublishIssue),
    deleteIssue: c.resolve(DeleteIssue),
    republishIssues: c.resolve(RepublishIssues),
    // 「編集が配信に反映済みか」を一覧・詳細で示すための配信状態。
    getIssueDeliveryStatuses: c.resolve(GetIssueDeliveryStatuses),
    getIssueDeliveryStatus: c.resolve(GetIssueDeliveryStatus),
    clock: c.resolve(TOKENS.CLOCK),
    setHeroImage: c.resolve(SetIssueHeroImage),
    generateHeroImage: c.resolve(GenerateIssueHeroImage),
    setHeroImageProvenance: c.resolve(SetIssueHeroImageProvenance),
    canUploadImage: c.resolve(TOKENS.IMAGE_STORE).canStore(),
    // 公開ページへのプレビュー導線。env（READER_BASE_URL）未設定なら null＝導線を出さない。
    readerBaseUrl: c.resolve(TOKENS.READER_BASE_URL),
    // 「バックグラウンドで生成」を選んだときだけ使う（同期実行の既存導線はそのまま残す）。
    enqueueGenerationJob: c.resolve(EnqueueGenerationJob),
    // 鍵は設定画面から登録・削除できるので、導線を出すかはルートがリクエストごとに判定する。
    ai: {
      generateIssueDraft: c.resolve(GenerateIssueDraft),
      generateIssueDrafts: c.resolve(GenerateIssueDrafts),
      discoverTrends: c.resolve(DiscoverTrends),
      getAiSettings: c.resolve(GetAiSettings),
    },
    // 意見マップは編集中の issue（＝トピック）に紐づくので、生成/配信/一覧/詳細編集を編集画面から行う。
    opinion: {
      generate: c.resolve(GenerateOpinionMapDraft),
      publish: c.resolve(PublishOpinionMap),
      getOpinionMaps: c.resolve(GetOpinionMaps),
      getOne: c.resolve(GetOpinionMap),
      update: c.resolve(UpdateOpinionMap),
      remove: c.resolve(DeleteOpinionMap),
      getDeliveryStatus: c.resolve(GetOpinionMapDeliveryStatus),
      getOutlets: c.resolve(GetOutlets),
      registry: c.resolve(TOKENS.OPINION_MAP_DRAFT_GENERATOR_REGISTRY),
    },
  },
  // 自動運用（審査 → 公開）の設定。
  pipeline: {
    getPipelineSettings: c.resolve(GetPipelineSettings),
    updatePipelineSettings: c.resolve(UpdatePipelineSettings),
  },
  // バックグラウンド生成ジョブの実行状況（実行中・直近の結果）。
  jobs: {
    getGenerationJobs: c.resolve(GetGenerationJobs),
    getGenerationJobDetail: c.resolve(GetGenerationJobDetail),
    cancelGenerationJob: c.resolve(CancelGenerationJob),
  },
  // 事象を中心にした編集（issue を作らない）。フォームの形はイシュー編集と同じで、宛先だけが違う。
  events: {
    getEventMap: c.resolve(GetEventMap),
    saveEventNode: c.resolve(SaveEventNode),
    deleteEventNode: c.resolve(DeleteEventNode),
    saveEventLink: c.resolve(SaveEventLink),
    deleteEventLink: c.resolve(DeleteEventLink),
    linkEventToFocal: c.resolve(TOKENS.LINK_EVENT_TO_FOCAL),
    expandEventMap: c.resolve(ExpandEventMap),
    extractIssue: c.resolve(ExtractIssueFromEvent),
    getIssuesFocusedOnEvent: c.resolve(GetIssuesFocusedOnEvent),
    searchEvents: c.resolve(SearchEvents),
    getCategories: c.resolve(GetCategories),
    getAiSettings: c.resolve(GetAiSettings),
  },
  outlets: {
    getOutlets: c.resolve(GetOutlets),
    getOutlet: c.resolve(GetOutlet),
    createOutlet: c.resolve(CreateOutlet),
    updateOutlet: c.resolve(UpdateOutlet),
  },
  images: {
    getHeroImages: c.resolve(GetHeroImages),
  },
  settings: {
    getAiSettings: c.resolve(GetAiSettings),
    updateAiSettings: c.resolve(UpdateAiSettings),
    saveAiCredential: c.resolve(SaveAiCredential),
    deleteAiCredential: c.resolve(DeleteAiCredential),
    notifications: {
      getNotificationSettings: c.resolve(GetNotificationSettings),
      saveNotificationWebhook: c.resolve(SaveNotificationWebhook),
      updateNotificationSubscription: c.resolve(UpdateNotificationSubscription),
      deleteNotificationWebhook: c.resolve(DeleteNotificationWebhook),
      sendTestNotification: c.resolve(SendTestNotification),
    },
  },
  // 定期生成（スケジュール）。画面は設定を保存するだけで、実行は k8s の CronJob（ティッカー）が
  // 叩く起動口から起きる。共有シークレット未設定なら口は閉じたままで、画面にその旨が出る。
  schedule: {
    getGenerationSchedule: c.resolve(GetGenerationSchedule),
    updateGenerationSchedule: c.resolve(UpdateGenerationSchedule),
    tickGenerationSchedule: c.resolve(TOKENS.TICK_GENERATION_SCHEDULE),
    getScheduleRuns: c.resolve(GetScheduleRuns),
    tickGuard: c.resolve(TOKENS.SCHEDULE_TICK_GUARD),
    // 計測が未設定なら配線されていないので、解決を試みず null を渡す（起動口が 503 を返す）。
    refreshRanking: c.isRegistered(TOKENS.PAGE_VIEW_SOURCE) ? c.resolve(RefreshRanking) : null,
  },
  regions: {
    getRegions: c.resolve(GetRegions),
    getRegion: c.resolve(GetRegion),
    createRegion: c.resolve(CreateRegion),
    updateRegion: c.resolve(UpdateRegion),
  },
  categories: {
    getCategories: c.resolve(GetCategories),
    getCategory: c.resolve(GetCategory),
    createCategory: c.resolve(CreateCategory),
    updateCategory: c.resolve(UpdateCategory),
  },
});

export default app;
