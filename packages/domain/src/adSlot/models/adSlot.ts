import { EntityBase } from "../../kernel";
import type { AdCreative } from "./adCreative";
import { AdSlotKey } from "./adSlotKey";
import { AdSlotMode } from "./adSlotMode";

/**
 * reader の広告枠 1 つぶんの設定。
 *
 * 枠の**位置**は {@link AdSlotKey} で固定されており（reader の配置と 1 対 1）、admin が決めるのは
 * 「そこに何を出すか」だけ。既定は AdSense に任せ、直販の広告主が付いたときに
 * {@link AdSlotMode.Direct} へ切り替えて {@link AdCreative} を差し込む。
 *
 * ID は枠キーと 1 対 1 なので、`key` を ID にする（枠が増減しない限り行も増減しない）。
 * @property key 枠の位置（{@link AdSlotKey}）。
 * @property mode 何を出すか（{@link AdSlotMode}）。
 * @property creative 直販バナーの素材。`mode` が `Direct` のときだけ意味を持つ。
 * @property note 運用メモ（契約期間・担当など）。表示には出さない。
 */
export class AdSlot extends EntityBase {
  readonly key: AdSlotKey;
  readonly mode: AdSlotMode;
  readonly creative: AdCreative | null;
  readonly note: string;

  /**
   * @param params - 生成パラメータ。
   * @param params.key - 枠の位置。
   * @param params.mode - 何を出すか。
   * @param params.creative - 直販バナーの素材。無ければ `null`。
   * @param params.note - 運用メモ。
   */
  constructor(params: {
    key: AdSlotKey;
    mode: AdSlotMode;
    creative: AdCreative | null;
    note?: string;
  }) {
    super(params.key);
    this.key = params.key;
    this.mode = params.mode;
    this.creative = params.creative;
    this.note = params.note ?? "";
  }

  /**
   * 枠キー・モードが既知の値で、直販なら素材が揃っているかを再帰的に判定する。
   *
   * **`Direct` なのに素材が無い/壊れている設定は許さない**——保存できてしまうと、reader が
   * 「広告を出すつもりの空箱」を描くことになる。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    if (!Object.values(AdSlotKey).includes(this.key)) return false;
    if (!Object.values(AdSlotMode).includes(this.mode)) return false;
    if (this.mode !== AdSlotMode.Direct) return true;
    return this.creative !== null && this.creative.isValid();
  }

  /**
   * この枠が直販バナーを出す状態かを返す。
   * @returns 直販バナーを出すなら `true`。
   */
  servesDirect(): boolean {
    return this.mode === AdSlotMode.Direct && this.creative !== null;
  }
}
