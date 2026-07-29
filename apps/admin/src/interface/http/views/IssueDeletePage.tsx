import { PublishStatus } from "@clarisse/domain";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 削除確認に出す記事の姿（表示に必要なぶんだけ）。
 * @property id - 記事 ID。
 * @property title - 見出し（日本語）。
 * @property slug - URL slug。
 * @property status - 公開状態。
 * @property nodeCount - 因果マップのノード数。
 * @property opinionMapCount - 一緒に消える意見マップの数。
 */
export interface IssueDeleteTarget {
  id: string;
  title: string;
  slug: string;
  status: PublishStatus;
  nodeCount: number;
  opinionMapCount: number;
}

/**
 * 記事の削除確認ページ。
 *
 * admin はクライアント JS を出さない（＝ブラウザの確認ダイアログを挟めない）ので、**確認を 1 画面
 * として挟む**。何が消えるかを先に見せてから実行させる——一覧のボタン 1 つで消えると、押し間違いが
 * そのまま取り返しのつかない操作になる。
 * @param props.target - 削除する記事（{@link IssueDeleteTarget}）。
 * @returns 確認ページの React 要素。
 */
export function IssueDeletePage({ target }: { target: IssueDeleteTarget }) {
  const published = target.status === PublishStatus.Published;
  return (
    <>
      <PageHead
        title="記事を削除する"
        description="この操作は元に戻せません。消えるものを確認してから実行してください。"
        actions={
          <a className="btn btn--ghost" href={`/issues/${target.id}/edit`}>
            ← 編集に戻る
          </a>
        }
      />

      {published ? (
        <div className="error" role="alert">
          この記事は<b>公開中</b>です。削除すると配信先（読者向けサイト）からも取り下げられ、 記事の
          URL は開けなくなります。
        </div>
      ) : null}

      <section className="panel">
        <div className="panel-h">
          <h2>{target.title}</h2>
          <span className="r mono">{target.slug}</span>
        </div>
        <div className="panel-b">
          <div className={styles.metaLine}>
            <span className="muted">因果マップ</span>
            <span>ノード {target.nodeCount} 件（出典を含めて消えます）</span>
          </div>
          <div className={styles.metaLine}>
            <span className="muted">意見マップ</span>
            <span>
              {target.opinionMapCount === 0
                ? "なし"
                : `${target.opinionMapCount} 件（記事と一緒に消えます）`}
            </span>
          </div>
          <div className={styles.metaLine}>
            <span className="muted">事象</span>
            <span>ほかの記事と共有しうるため残します</span>
          </div>

          <div className={styles.formActions}>
            <form method="post" action={`/issues/${target.id}/delete`}>
              <button className="btn btn--danger" type="submit">
                削除する
              </button>
            </form>
            <a className="btn btn--ghost" href={`/issues/${target.id}/edit`}>
              やめる
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
