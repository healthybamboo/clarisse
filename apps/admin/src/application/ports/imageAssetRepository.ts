// 画像ライブラリの永続化契約。admin でしか使わない（reader は選ばれた 1 枚の URL だけを見る）ので
// 共有 domain には置かず、消費側 admin の application 層に定義する。
import type { ImageAsset } from "@clarisse/domain";

/**
 * 画像ライブラリの保管契約。
 */
export interface ImageAssetRepository {
  /**
   * 画像を保存する（無ければ挿入・あれば更新）。
   * @param asset - 保存する {@link ImageAsset}。
   */
  save(asset: ImageAsset): Promise<void>;

  /**
   * ID で 1 枚取る。
   * @param id - 画像 ID。
   * @returns 該当画像。無ければ `null`。
   */
  findById(id: string): Promise<ImageAsset | null>;

  /**
   * 登録済みの画像をすべて取る（一覧画面・選択の候補に使う）。
   * @returns 画像の配列。1 枚も無ければ空配列。
   */
  findAll(): Promise<ImageAsset[]>;

  /**
   * 画像を削除する。
   * @param id - 画像 ID。
   */
  delete(id: string): Promise<void>;
}
