import type { GenerationJobParams } from "../../jobs/generationJobParams.ts";

/**
 * ジョブを積むときの検証済みコマンド。
 *
 * 種別（`kind`）と項目総数は `params` から導けるので受け取らない（二重管理しない）。
 * @property id - 採番済みのジョブ ID（UUID 文字列。interface 層で採番する）。
 * @property label - 何を作るジョブかを 1 行で表す表示名（一覧に出す）。
 * @property params - 種別ごとの入力（{@link GenerationJobParams}）。
 */
export interface NewGenerationJobCommand {
  id: string;
  label: string;
  params: GenerationJobParams;
}
