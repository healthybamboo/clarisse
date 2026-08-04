import {
  EpistemicLabel,
  ImageProvenance,
  NodePosition,
  PublishStatus,
  RegionCode,
} from "@clarisse/domain";
import { DeliveryState } from "../../../application/delivery/deliveryStatus.ts";
import { GenerationJobKind } from "../../../application/jobs/generationJobKind.ts";
import { GenerationJobState } from "../../../application/jobs/generationJobState.ts";
import { ScheduleFrequency } from "../../../application/schedule/scheduleFrequency.ts";
import { AiEffort } from "../../../application/usecases/aiSettings/aiEffort.ts";
import { AiProvider } from "../../../application/usecases/aiSettings/aiProvider.ts";
import { NotificationEvent } from "../../../application/usecases/notification/notificationEvent.ts";
import { ScheduleTickOutcome } from "../../../application/usecases/schedule/tickGenerationSchedule.ts";

// admin UI は日本語運用。言語非依存の domain enum を画面に出すための日本語ラベル表。
// 表示専用の対応表なので interface 層（ビュー）に置く（ドメインには持ち込まない）。

/**
 * 公開状態（{@link PublishStatus}）の日本語表示ラベル。
 */
export const PUBLISH_STATUS_LABELS: Readonly<Record<PublishStatus, string>> = {
  [PublishStatus.Draft]: "下書き",
  [PublishStatus.Published]: "公開",
  [PublishStatus.Archived]: "取り下げ",
};

/**
 * 公開状態に対応する pill のバリアントクラス（`console.css` の `.pill--*`）。
 */
export const PUBLISH_STATUS_PILL: Readonly<Record<PublishStatus, string>> = {
  [PublishStatus.Draft]: "pill--draft",
  [PublishStatus.Published]: "pill--published",
  [PublishStatus.Archived]: "pill--archived",
};

/**
 * 公開状態の選択肢（値と日本語ラベルの組）。フォームの `<select>` を描くための順序付き配列。
 */
export const PUBLISH_STATUS_OPTIONS: ReadonlyArray<{ value: PublishStatus; label: string }> =
  Object.values(PublishStatus).map((value) => ({ value, label: PUBLISH_STATUS_LABELS[value] }));

/**
 * 画像の出所（{@link ImageProvenance}）の日本語表示ラベル。
 *
 * 選択肢に並ぶので語は短くする。「AI生成を選ぶと読者に明示される」といった結果は、選択肢の文言に
 * 詰め込まず注記で伝える（選択肢が長いと並べたときに読めない）。
 */
export const IMAGE_PROVENANCE_LABELS: Readonly<Record<ImageProvenance, string>> = {
  [ImageProvenance.AiGenerated]: "AI生成",
  [ImageProvenance.StockFree]: "フリー素材",
  [ImageProvenance.OwnPhoto]: "自前で撮影",
};

/**
 * 画像の出所の選択肢（値と日本語ラベルの組）。
 *
 * **記録しない**（＝借用画像や出所を決めていない画像）を空文字の選択肢として先頭に置く。
 * 出所は必須ではないので、選ばない状態を選べる必要がある。
 */
export const IMAGE_PROVENANCE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "記録しない" },
  ...Object.values(ImageProvenance).map((value) => ({
    value: value as string,
    label: IMAGE_PROVENANCE_LABELS[value],
  })),
];

/**
 * 配信状態（{@link DeliveryState}）の日本語表示ラベル。
 *
 * 「公開状態（下書き/公開）」とは別の軸で、**編集内容が配信キャッシュに反映済みか**を表す。
 */
export const DELIVERY_STATE_LABELS: Readonly<Record<DeliveryState, string>> = {
  [DeliveryState.Undelivered]: "未配信",
  [DeliveryState.Stale]: "未適用（要再配信）",
  [DeliveryState.UpToDate]: "適用済み",
};

/**
 * 配信状態に対応する pill のバリアントクラス（`console.css` の `.pill--*`）。
 */
export const DELIVERY_STATE_PILL: Readonly<Record<DeliveryState, string>> = {
  [DeliveryState.Undelivered]: "pill--soft",
  [DeliveryState.Stale]: "pill--pending",
  [DeliveryState.UpToDate]: "pill--published",
};

/**
 * 配信状態の補足説明（バッジだけでは伝わらない「次に何をすべきか」を添える）。
 */
export const DELIVERY_STATE_HINTS: Readonly<Record<DeliveryState, string>> = {
  [DeliveryState.Undelivered]: "まだ一度も配信していません。配信すると reader に出ます。",
  [DeliveryState.Stale]: "配信したあとに編集されています。再配信すると reader へ反映されます。",
  [DeliveryState.UpToDate]: "最新の編集内容が reader に反映済みです。",
};

/**
 * バックグラウンド生成ジョブの状態（{@link GenerationJobState}）の日本語表示ラベル。
 */
export const GENERATION_JOB_STATE_LABELS: Readonly<Record<GenerationJobState, string>> = {
  [GenerationJobState.Queued]: "待機中",
  [GenerationJobState.Running]: "実行中",
  [GenerationJobState.Succeeded]: "完了",
  [GenerationJobState.Failed]: "失敗",
  [GenerationJobState.RateLimited]: "上限で停止",
  [GenerationJobState.Cancelled]: "中止",
};

/**
 * ジョブ状態に対応する pill のバリアントクラス（`console.css` の `.pill--*`）。
 *
 * 配信状態バッジ（{@link DELIVERY_STATE_PILL}）と同じ流儀で色を割り当てる: これから/途中は
 * 中間色、決着した成功は published、要対応は breaking。
 */
export const GENERATION_JOB_STATE_PILL: Readonly<Record<GenerationJobState, string>> = {
  [GenerationJobState.Queued]: "pill--soft",
  [GenerationJobState.Running]: "pill--pending",
  [GenerationJobState.Succeeded]: "pill--published",
  [GenerationJobState.Failed]: "pill--breaking",
  [GenerationJobState.RateLimited]: "pill--draft",
  [GenerationJobState.Cancelled]: "pill--draft",
};

/**
 * ジョブ状態の補足説明（バッジだけでは伝わらない「いま何が起きているか」を添える）。
 */
export const GENERATION_JOB_STATE_HINTS: Readonly<Record<GenerationJobState, string>> = {
  [GenerationJobState.Queued]: "順番待ちです。前のジョブが終わり次第、自動で始まります。",
  [GenerationJobState.Running]:
    "サーバ側で実行中です。ブラウザを閉じても処理は続きます（終わると通知が飛びます）。",
  [GenerationJobState.Succeeded]: "最後まで実行し終えました。生成物は下書きとして残っています。",
  [GenerationJobState.Failed]: "実行できずに終わりました。理由を確認してもう一度実行してください。",
  [GenerationJobState.RateLimited]:
    "AI のレート上限に当たったため、その時点で安全に停止しました。時間をおいて残りを実行してください。",
  [GenerationJobState.Cancelled]:
    "中止しました。実行中だった場合、その時点までに作られた記事は下書きとして残っています。",
};

/**
 * バックグラウンド生成ジョブの種別（{@link GenerationJobKind}）の日本語表示ラベル。
 */
export const GENERATION_JOB_KIND_LABELS: Readonly<Record<GenerationJobKind, string>> = {
  [GenerationJobKind.TrendDiscovery]: "トピックの抽出",
  [GenerationJobKind.IssueDrafts]: "イシューの下書き生成",
  [GenerationJobKind.OpinionMap]: "意見マップ生成",
};

/**
 * 定期生成の頻度（{@link ScheduleFrequency}）の日本語表示ラベル。
 */
export const SCHEDULE_FREQUENCY_LABELS: Readonly<Record<ScheduleFrequency, string>> = {
  [ScheduleFrequency.Daily]: "毎日（指定した時刻に 1 回）",
  [ScheduleFrequency.EveryNHours]: "指定した時間ごと",
};

/**
 * 定期生成の頻度の選択肢（値と日本語ラベルの組）。フォームの `<select>` を描くための順序付き配列。
 */
export const SCHEDULE_FREQUENCY_OPTIONS: ReadonlyArray<{
  value: ScheduleFrequency;
  label: string;
}> = Object.values(ScheduleFrequency).map((value) => ({
  value,
  label: SCHEDULE_FREQUENCY_LABELS[value],
}));

/**
 * 配信国/地域コード（{@link RegionCode}）の日本語表示ラベル。
 */
export const REGION_CODE_LABELS: Readonly<Record<RegionCode, string>> = {
  [RegionCode.UnitedStates]: "米国",
  [RegionCode.Japan]: "日本",
  [RegionCode.International]: "国際（EN 既定）",
};

/**
 * 地域コードの選択肢（値と日本語ラベルの組）。
 */
export const REGION_CODE_OPTIONS: ReadonlyArray<{ value: RegionCode; label: string }> =
  Object.values(RegionCode).map((value) => ({ value, label: REGION_CODE_LABELS[value] }));

/**
 * カテゴリ配色トークンの選択肢（`@clarisse/ui` の `theme.css` が定義する `--cat-*` 変数）。
 *
 * 値は CSS カスタムプロパティ名そのもの（reader が `var(--cat-econ)` として当てる）。配色の唯一の
 * 定義はテーマ側なので、ここは「選べる名前と日本語ラベル」の対応表だけを持つ。
 */
export const CATEGORY_COLOR_TOKEN_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "--cat-breaking", label: "速報（レッド）" },
  { value: "--cat-world", label: "国際（パープル）" },
  { value: "--cat-politics", label: "政治（インディゴ）" },
  { value: "--cat-econ", label: "経済（グリーン）" },
  { value: "--cat-business", label: "ビジネス（ブロンズ）" },
  { value: "--cat-it", label: "テクノロジー（ブルー）" },
  { value: "--cat-science", label: "科学（ティール）" },
  { value: "--cat-health", label: "健康（ローズ）" },
  { value: "--cat-climate", label: "気候・環境（エメラルド）" },
  { value: "--cat-culture", label: "文化（オーキッド）" },
  { value: "--cat-sports", label: "スポーツ（オレンジ）" },
  { value: "--cat-domestic", label: "国内（ティール）" },
  { value: "--cat-life", label: "暮らし（アンバー）" },
];

/**
 * カテゴリ配色トークンの日本語表示ラベル（一覧表示用の逆引き）。
 */
export const CATEGORY_COLOR_TOKEN_LABELS: Readonly<Record<string, string>> = Object.fromEntries(
  CATEGORY_COLOR_TOKEN_OPTIONS.map((option) => [option.value, option.label]),
);

/**
 * 因果ノードの位置づけ（{@link NodePosition}）の日本語表示ラベル。
 */
export const NODE_POSITION_LABELS: Readonly<Record<NodePosition, string>> = {
  [NodePosition.Cause]: "原因",
  [NodePosition.Focal]: "注目",
  [NodePosition.Future]: "未来",
};

/**
 * 認識ラベル（{@link EpistemicLabel}）の日本語表示ラベル。
 */
export const EPISTEMIC_LABEL_LABELS: Readonly<Record<EpistemicLabel, string>> = {
  [EpistemicLabel.Fact]: "事実",
  [EpistemicLabel.Background]: "背景",
  [EpistemicLabel.Prediction]: "予測",
  [EpistemicLabel.Disputed]: "諸説あり",
};

/**
 * 認識ラベルの選択肢（値と日本語ラベルの組）。
 */
export const EPISTEMIC_LABEL_OPTIONS: ReadonlyArray<{ value: EpistemicLabel; label: string }> =
  Object.values(EpistemicLabel).map((value) => ({
    value,
    label: EPISTEMIC_LABEL_LABELS[value],
  }));

/**
 * 認識ラベルに対応する意味色タグのクラス（`console.css` の `.tag--*`）。
 *
 * 「諸説あり」だけは破線の {@link EpistemicLabel.Disputed} 用スタイルを使い、他は位置づけ側の
 * 色（原因＝褐色 / 未来＝青緑）に委ねるため呼び出し側で補う。
 * @param label - 認識ラベル。
 * @param position - ノードの位置づけ。
 * @returns 付与する `.tag--*` クラス名。
 */
export function epistemicTagClass(label: EpistemicLabel, position: NodePosition): string {
  if (label === EpistemicLabel.Disputed) return "tag--disputed";
  if (position === NodePosition.Focal) return "tag--focus";
  return position === NodePosition.Cause ? "tag--cause" : "tag--future";
}

/**
 * AI プロバイダ（{@link AiProvider}）の日本語表示ラベル。
 */
export const AI_PROVIDER_LABELS: Readonly<Record<AiProvider, string>> = {
  [AiProvider.Anthropic]: "Anthropic Claude",
  [AiProvider.OpenAI]: "OpenAI",
  [AiProvider.Gemini]: "Google Gemini",
};

/**
 * 思考の深さ（{@link AiEffort}）の日本語表示ラベル。
 */
export const AI_EFFORT_LABELS: Readonly<Record<AiEffort, string>> = {
  [AiEffort.Low]: "低",
  [AiEffort.Medium]: "中",
  [AiEffort.High]: "高（既定）",
  [AiEffort.XHigh]: "特高",
  [AiEffort.Max]: "最大",
};

/**
 * 思考の深さの使い分けの目安（選択肢に添える 1 行）。
 */
export const AI_EFFORT_HINTS: Readonly<Record<AiEffort, string>> = {
  [AiEffort.Low]: "最速・最安。件数を試すとき",
  [AiEffort.Medium]: "コスト重視",
  [AiEffort.High]: "多くの用途はこれで足りる",
  [AiEffort.XHigh]: "調査・構造化などエージェント的な生成向け",
  [AiEffort.Max]: "正しさをコストより優先するとき",
};

/**
 * 思考の深さの選択肢（値・ラベル・目安の組）。`<select>` を描くための順序付き配列。
 */
export const AI_EFFORT_OPTIONS: ReadonlyArray<{
  value: AiEffort;
  label: string;
  hint: string;
}> = Object.values(AiEffort).map((value) => ({
  value,
  label: AI_EFFORT_LABELS[value],
  hint: AI_EFFORT_HINTS[value],
}));

/**
 * AI プロバイダの API キーを渡す環境変数名。設定画面で「何を入れれば使えるか」を示すために出す。
 */
export const AI_PROVIDER_ENV_KEYS: Readonly<Record<AiProvider, string>> = {
  [AiProvider.Anthropic]: "ANTHROPIC_API_KEY",
  [AiProvider.OpenAI]: "OPENAI_API_KEY",
  [AiProvider.Gemini]: "GEMINI_API_KEY",
};

/**
 * 通知イベント（{@link NotificationEvent}）の日本語表示ラベル。
 */
export const NOTIFICATION_EVENT_LABELS: Readonly<Record<NotificationEvent, string>> = {
  [NotificationEvent.AiGenerationCompleted]: "AI 生成が完了したとき",
};

/**
 * 通知イベントの補足説明（何をしたときに飛ぶのかを画面で示す）。
 */
export const NOTIFICATION_EVENT_HINTS: Readonly<Record<NotificationEvent, string>> = {
  [NotificationEvent.AiGenerationCompleted]:
    "「AI で作る」でのイシュー下書き生成と、意見マップ生成が終わったタイミング。",
};

/**
 * 通知イベントの選択肢（値・ラベル・補足の組）。フォームのチェックボックスを描くための順序付き配列。
 */
export const NOTIFICATION_EVENT_OPTIONS: ReadonlyArray<{
  value: NotificationEvent;
  label: string;
  hint: string;
}> = Object.values(NotificationEvent).map((value) => ({
  value,
  label: NOTIFICATION_EVENT_LABELS[value],
  hint: NOTIFICATION_EVENT_HINTS[value],
}));

/**
 * 定期実行の結末（{@link ScheduleTickOutcome}）の日本語表示ラベル。
 */
export const SCHEDULE_OUTCOME_LABELS: Readonly<Record<ScheduleTickOutcome, string>> = {
  [ScheduleTickOutcome.NotDue]: "実行対象外",
  [ScheduleTickOutcome.Queued]: "積んだ",
  [ScheduleTickOutcome.NothingToQueue]: "対象なし",
  [ScheduleTickOutcome.RateLimited]: "上限で停止",
  [ScheduleTickOutcome.Failed]: "失敗",
};

/**
 * 定期実行の結末に対応する pill のバリアントクラス。
 *
 * 「対象なし」は失敗ではないが**放っておくと記事が増えない**ので、成功と同じ色にはしない。
 */
export const SCHEDULE_OUTCOME_PILL: Readonly<Record<ScheduleTickOutcome, string>> = {
  [ScheduleTickOutcome.NotDue]: "pill--soft",
  [ScheduleTickOutcome.Queued]: "pill--published",
  [ScheduleTickOutcome.NothingToQueue]: "pill--pending",
  [ScheduleTickOutcome.RateLimited]: "pill--draft",
  [ScheduleTickOutcome.Failed]: "pill--breaking",
};
