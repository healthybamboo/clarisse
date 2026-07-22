/**
 * 操作結果メッセージ（成功 = `.flash` / 失敗 = `.error`）。
 *
 * クラス名と `role` は `@clarisse/ui` のグローバル定義。e2e が固定クラス名で掴むため
 * CSS Modules には置かない。どちらも未指定なら何も描かない。
 * @param props.flash - 成功メッセージ。
 * @param props.error - 失敗メッセージ（改行はそのまま表示される）。
 * @returns メッセージの React 要素。表示するものが無ければ `null`。
 */
export function FlashMessage({ flash, error }: { flash?: string; error?: string }) {
  if (!flash && !error) return null;
  return (
    <>
      {flash ? (
        <div className="flash" role="status">
          {flash}
        </div>
      ) : null}
      {error ? (
        <div className="error" role="alert">
          {error}
        </div>
      ) : null}
    </>
  );
}
