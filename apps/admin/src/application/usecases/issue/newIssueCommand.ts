// ユースケースの入力契約（コマンド）。境界検証は interface 層（zod）が担い、ユースケースは
// この「検証済み・型付き」コマンドだけを受け取る（生入力 unknown を受けない）。型は domain の
// enum と i18n の I18nText を使うプレーンな DTO（VO ではなく素の値）。
import type {
  EpistemicLabel,
  ImageProvenance,
  NodePosition,
  PublishStatus,
} from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";

/**
 * 出典の入力コマンド（{@link Source} に対応する素の値）。
 * @property outlet - 媒体名。
 * @property title - 記事見出し。
 * @property url - 記事 URL（許可形は VO `Source` が担う）。
 * @property note - 要点（{@link I18nText}）。
 * @property imageUrl - 記事の代表画像（og:image）。取れていなければ `null`／省略。
 */
/**
 * 借りてきた画像の出所（コマンド）。
 * @property outlet - 媒体名。
 * @property url - 借用元の記事 URL（http/https）。
 */
export interface ImageCreditCommand {
  outlet: string;
  url: string;
}

export interface SourceCommand {
  outlet: string;
  title: string;
  url: string;
  note: I18nText;
  imageUrl?: string | null;
}

/**
 * 因果ノードの入力コマンド。
 * @property id - ノード ID。
 * @property position - 位置づけ（{@link NodePosition}）。
 * @property title - 見出し（{@link I18nText}）。
 * @property description - 説明（{@link I18nText}）。
 * @property confidence - 確信度（0–100 の想定。範囲検証は VO `Confidence` が担う）。
 * @property label - 認識ラベル（{@link EpistemicLabel}）。
 * @property parentId - 親ノード ID。ルートは `null`。
 * @property order - 兄弟間の表示順。
 * @property sources - 出典（{@link SourceCommand}）。省略時は出典なし。
 */
export interface CausalNodeCommand {
  id: string;
  position: NodePosition;
  title: I18nText;
  description: I18nText;
  confidence: number;
  label: EpistemicLabel;
  parentId: string | null;
  order: number;
  sources?: SourceCommand[];
}

/**
 * 因果エッジの入力コマンド。
 * @property id - エッジ ID。
 * @property fromNodeId - 起点ノード ID。
 * @property toNodeId - 終点ノード ID。
 * @property weight - リンクの強さ（0.0–1.0 の想定。範囲検証は VO `Weight` が担う）。
 */
export interface CausalEdgeCommand {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  weight: number;
}

/**
 * Issue の作成/更新でユースケースが受け取る検証済みコマンド（因果マップ内包）。
 * @property id - Issue ID。
 * @property slug - URL slug（許可形の検証は VO `Slug` が担う）。
 * @property categoryId - カテゴリ ID。
 * @property title - 見出し（{@link I18nText}）。
 * @property lead - リード文（{@link I18nText}）。
 * @property status - 公開状態（{@link PublishStatus}）。
 * @property publishedAt - 公開時刻（ISO 8601 UTC）。未公開なら `null`。
 * @property heroImageUrl - ヒーロー画像の公開 URL。未設定なら `null`。
 * @property heroImageProvenance - ヒーロー画像の出所種別（{@link ImageProvenance}）。AI 生成でない
 *   なら `null`。メタ編集の往復で持ち越すので、コマンドにも載せる。
 * @property causalMap - 因果マップ（ノード/エッジのコマンド）。
 */
export interface NewIssueCommand {
  id: string;
  slug: string;
  categoryId: string;
  title: I18nText;
  lead: I18nText;
  status: PublishStatus;
  publishedAt: string | null;
  heroImageUrl: string | null;
  heroImageCredit?: ImageCreditCommand | null;
  heroImageProvenance?: ImageProvenance | null;
  causalMap: {
    nodes: CausalNodeCommand[];
    edges: CausalEdgeCommand[];
  };
}
