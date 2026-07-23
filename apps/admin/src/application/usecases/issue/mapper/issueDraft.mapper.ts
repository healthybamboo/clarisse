import { type DualMapper, EpistemicLabel, NodePosition } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { IssueMetaCommand } from "../issueMetaCommand.ts";
import type { NewIssueCommand } from "../newIssueCommand.ts";

/** 新規 Issue の焦点ノードに与える既定の確信度（0–100）。編集画面で後から調整する。 */
const DEFAULT_FOCAL_CONFIDENCE = 100;

/**
 * メタ入力 ＋ 焦点ノード ID → 作成用コマンド（T = NewIssueCommand）。
 *
 * 因果マップは「焦点ノードがちょうど 1 つ」でなければ妥当にならないため、新規作成では見出し・
 * リードをそのまま写した焦点ノードを 1 つだけ持つマップを組み立てる（原因・未来は作成後に足す）。
 * ID の採番は非決定なので呼び出し側（interface）から受け取り、本マッパーは純粋に保つ。
 */
@injectable()
export class IssueDraftMapper implements DualMapper<IssueMetaCommand, string, NewIssueCommand> {
  /**
   * メタと焦点ノード ID から作成用コマンドを組み立てる。
   * @param meta - 検証済みのメタ入力（{@link IssueMetaCommand}）。`id` が Issue ID になる。
   * @param focalNodeId - 生成する焦点ノードの ID（UUID 文字列）。
   * @returns 焦点ノード 1 つだけを持つ {@link NewIssueCommand}。
   */
  map(meta: IssueMetaCommand, focalNodeId: string): NewIssueCommand {
    return {
      id: meta.id,
      slug: meta.slug,
      categoryId: meta.categoryId,
      title: meta.title,
      lead: meta.lead,
      status: meta.status,
      publishedAt: meta.publishedAt,
      heroImageUrl: null,
      causalMap: {
        nodes: [
          {
            id: focalNodeId,
            position: NodePosition.Focal,
            title: meta.title,
            description: meta.lead,
            confidence: DEFAULT_FOCAL_CONFIDENCE,
            label: EpistemicLabel.Fact,
            parentId: null,
            order: 0,
          },
        ],
        edges: [],
      },
    };
  }
}
