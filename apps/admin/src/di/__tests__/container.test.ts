import "reflect-metadata";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ExtractIssueFromEvent } from "../../application/usecases/event/extractIssueFromEvent.ts";
import { GetEventMap } from "../../application/usecases/event/getEventMap.ts";
import { SaveEventNode } from "../../application/usecases/event/saveEventNode.ts";
import { EnqueueGenerationJob } from "../../application/usecases/generationJob/enqueueGenerationJob.ts";
import { GetGenerationJobs } from "../../application/usecases/generationJob/getGenerationJobs.ts";
import { RecoverInterruptedGenerationJobs } from "../../application/usecases/generationJob/recoverInterruptedGenerationJobs.ts";
import { GenerateIssueDraft } from "../../application/usecases/issue/generateIssueDraft.ts";
import { PublishIssues } from "../../application/usecases/issue/publishIssues.ts";
import { GenerateOpinionMapDraft } from "../../application/usecases/opinionMap/generateOpinionMapDraft.ts";
import { PublishOpinionMap } from "../../application/usecases/opinionMap/publishOpinionMap.ts";
import { buildContainer } from "../container.ts";
import { TOKENS } from "../tokens.ts";

// composition root の回帰: マスタ鍵（CLARISSE_SECRET_KEY）が無い環境でも起動できること。
// SECRET_BOX を `useValue: null` で登録すると tsyringe が注入時に落ちるため、useFactory で登録している。
// この経路（AI キー保管の解決）が例外にならないことを実際の buildContainer で担保する。
describe("buildContainer", () => {
  const original = { ...process.env };

  beforeEach(() => {
    delete process.env.CLARISSE_SECRET_KEY;
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it("正常系: CLARISSE_SECRET_KEY 未設定でも AI キー保管を解決でき、保管不可になる", () => {
    const c = buildContainer();
    const repo = c.resolve(TOKENS.AI_CREDENTIAL_REPOSITORY);
    // マスタ鍵が無いので封緘できない＝画面からのキー登録は不可（起動自体は成功する）。
    expect(repo.canStore()).toBe(false);
  });

  it("正常系: CLARISSE_SECRET_KEY があれば保管可能になる", () => {
    // 32 バイトを base64 で（openssl rand -base64 32 相当）。
    process.env.CLARISSE_SECRET_KEY = Buffer.alloc(32, 7).toString("base64");
    const c = buildContainer();
    expect(c.resolve(TOKENS.AI_CREDENTIAL_REPOSITORY).canStore()).toBe(true);
  });

  // remote(Cloudflare) publish 構成では WranglerD1Publisher/D1Target を登録しない（HTTP 経路になる）。
  // publisher が sink 抽象でなく WranglerD1Publisher を直接注入していると、この構成で起動時に DI が
  // 落ちる（過去 staging admin の rollout タイムアウトの原因）。両 publish ユースケースの解決で担保する。
  it("正常系: remote(Cloudflare) 構成でも publish ユースケースを解決できる（起動時 DI 落ち防止）", () => {
    process.env.CLARISSE_PUBLISH_ENV = "staging";
    process.env.CLOUDFLARE_ACCOUNT_ID = "acc";
    process.env.CLOUDFLARE_API_TOKEN = "tok";
    process.env.CLOUDFLARE_D1_DATABASE_ID = "db";
    const c = buildContainer();
    expect(() => c.resolve(PublishOpinionMap)).not.toThrow();
    expect(() => c.resolve(PublishIssues)).not.toThrow();
  });

  // 事象中心の編集は EVENT_MAP_COMMAND_MAPPER / LINK_EVENT_TO_FOCAL を注入する。composition root で
  // これらの登録が漏れると、画面を開いた瞬間ではなく起動時の DI 解決で落ちるので、ここで担保する。
  it("正常系: 事象中心の編集のユースケースを解決できる", () => {
    const c = buildContainer();
    expect(() => c.resolve(GetEventMap)).not.toThrow();
    expect(() => c.resolve(SaveEventNode)).not.toThrow();
    expect(() => c.resolve(ExtractIssueFromEvent)).not.toThrow();
    expect(() => c.resolve(TOKENS.LINK_EVENT_TO_FOCAL)).not.toThrow();
  });

  // 生成ユースケースは NotifyEvent を注入する。通知の宛先が未登録・マスタ鍵無しでも、AI 生成の
  // 導線ごと起動時 DI で落ちてはいけない（通知は「あれば送る」おまけであって前提条件ではない）。
  it("正常系: 通知が未設定でも生成ユースケースを解決できる（通知は任意）", () => {
    const c = buildContainer();
    expect(() => c.resolve(GenerateIssueDraft)).not.toThrow();
    expect(() => c.resolve(GenerateOpinionMapDraft)).not.toThrow();
    expect(c.resolve(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY).canStore()).toBe(false);
  });

  // バックグラウンド生成はジョブ投入・実行・起動時の拾い直しが 1 本の鎖でつながる（投入 → 実行口 →
  // 実行ユースケース → 各生成ユースケース）。どこか 1 つでも登録が漏れると、画面を開いた瞬間ではなく
  // 起動時（app.ts の拾い直し）で落ちるので、ここで鎖ごと解決できることを担保する。
  it("正常系: バックグラウンド生成のユースケースと実行口を解決できる", () => {
    const c = buildContainer();
    expect(() => c.resolve(EnqueueGenerationJob)).not.toThrow();
    expect(() => c.resolve(GetGenerationJobs)).not.toThrow();
    expect(() => c.resolve(RecoverInterruptedGenerationJobs)).not.toThrow();
    expect(() => c.resolve(TOKENS.RUN_GENERATION_JOB)).not.toThrow();
  });

  it("正常系: ジョブの実行口は singleton（待ち行列をインスタンス間で分けない）", () => {
    const c = buildContainer();
    expect(c.resolve(TOKENS.GENERATION_JOB_QUEUE)).toBe(c.resolve(TOKENS.GENERATION_JOB_QUEUE));
  });
});
