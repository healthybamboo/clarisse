// 生成した記事の審査結果。admin の運用概念（reader へは配信しない）なので @clarisse/domain には置かない。

/**
 * 審査の判定。
 *
 * 「合格」だけが自動公開の対象になる。落ちたものは**捨てずに保留**し、理由を添えて人の判断へ回す
 * （自動で消すと、直せば通る記事まで失う）。
 */
export enum ReviewVerdict {
  /** 基準を満たした（設定次第で自動公開される）。 */
  Passed = "passed",
  /** 基準に届かず保留。理由を添えて人の判断を待つ。 */
  Held = "held",
}

/**
 * 機械チェック 1 項目の結果。
 *
 * 見れば分かる欠陥（出典が無い・リンクが切れている等）は AI の気分に左右させず、ここで確実に落とす。
 * @property key - 項目の識別子（永続化・画面のキー）。
 * @property label - 画面に出す項目名。
 * @property passed - 満たしていれば `true`。
 * @property fatal - 満たさないと**点数によらず不合格**にする項目なら `true`。
 * @property detail - 落ちた理由（満たしていれば `null`）。
 */
export interface ReviewCheck {
  key: string;
  label: string;
  passed: boolean;
  fatal: boolean;
  detail: string | null;
}

/**
 * 記事 1 本の審査結果。
 * @property score - 総合点（0–100）。AI 採点が使えなかった場合は機械チェックだけから決める。
 * @property verdict - 判定（{@link ReviewVerdict}）。
 * @property checks - 機械チェックの内訳（{@link ReviewCheck}）。
 * @property notes - 人が読む指摘（AI の講評と、落ちた機械チェックの理由）。
 */
export interface ArticleReview {
  score: number;
  verdict: ReviewVerdict;
  checks: ReviewCheck[];
  notes: string;
}
