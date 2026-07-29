// 生成 → 審査 → 公開 の自動運用に関する設定。admin の運用概念なので @clarisse/domain には置かない。

/**
 * 自動運用の設定。
 *
 * `autoPublish` は**既定でオフ**。オンにすると審査に通った記事が人の目を通らずに実サイトへ出るので、
 * 「意図して有効にした」ことが記録に残る形にしておく。
 * @property autoPublish - 審査に合格した記事を自動で公開・配信するなら `true`。
 * @property passingScore - 合格とみなす最低点（0–100）。
 * @property updatedAt - 最終保存時刻（ISO 8601 UTC）。一度も保存していなければ `null`。
 */
export interface PipelineSettings {
  autoPublish: boolean;
  passingScore: number;
  updatedAt: string | null;
}

/** 合格点の既定値。まず保留側に倒し、運用しながら下げられるようにする。 */
export const DEFAULT_PASSING_SCORE = 80;

/** 合格点として選べる値。自由入力にせず、運用で意味のある刻みだけを出す。 */
export const PASSING_SCORE_OPTIONS: readonly number[] = [60, 65, 70, 75, 80, 85, 90, 95];

/**
 * 未設定のときに使う既定の設定。
 *
 * **自動公開はオフ**。設定を保存する前に記事が勝手に公開されることがないようにする。
 */
export const DEFAULT_PIPELINE_SETTINGS: PipelineSettings = {
  autoPublish: false,
  passingScore: DEFAULT_PASSING_SCORE,
  updatedAt: null,
};
