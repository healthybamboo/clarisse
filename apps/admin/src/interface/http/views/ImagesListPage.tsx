import { ImageProvenance, PublishStatus } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import type { HeroImageEntry } from "../../../application/usecases/issue/heroImageEntry.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 画像一覧ページ。記事に設定されている画像を「どの記事の・どの URL か」で並べる。
 *
 * **画像そのものは表示しない。** 一覧で `<img>` を並べると行数ぶんの画像リクエストが飛び、確認したい
 * 「紐づきと保持先」に対して代償が大きすぎる。URL はテキストのリンクで出し、見たいものだけ開かせる。
 * @param props.entries - 一覧に出す画像（{@link HeroImageEntry}）。
 * @returns 画像一覧ページの React 要素。
 */
export function ImagesListPage({ entries }: { entries: HeroImageEntry[] }) {
  const aiCount = entries.filter(
    (entry) => entry.provenance === ImageProvenance.AiGenerated,
  ).length;

  return (
    <>
      <PageHead title="画像" description="記事に設定されている画像の一覧" />

      <section className="panel">
        <div className="panel-h">
          <h2>記事の画像</h2>
          <span className="r">
            {entries.length} 件 / AI 生成 {aiCount} 件
          </span>
        </div>
        <div className="panel-b flush scroll-x">
          <table className="table">
            <thead>
              <tr>
                <th>ニュース</th>
                <th>状態</th>
                <th>出所</th>
                <th>保持先 URL</th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={4} className={styles.emptyRow}>
                    画像が設定された記事はまだありません。
                  </td>
                </tr>
              ) : (
                entries.map((entry) => (
                  <tr key={entry.issueId}>
                    <td>
                      <a className="ttl" href={`/issues/${entry.issueId}/edit?tab=meta`}>
                        {t(entry.issueTitle, "ja")}
                      </a>
                      <div className="sub mono">{entry.issueId}</div>
                    </td>
                    <td>
                      <span
                        className={`pill ${
                          entry.issueStatus === PublishStatus.Published
                            ? "pill--published"
                            : "pill--pending"
                        }`}
                      >
                        <span className="dot" />
                        {entry.issueStatus === PublishStatus.Published ? "公開" : "下書き"}
                      </span>
                    </td>
                    <td>
                      {entry.provenance === ImageProvenance.AiGenerated ? (
                        <span className="chip">AI生成</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td className={styles.imageUrlCell}>
                      {/* 画像は開かない限り読み込ませない（一覧でリクエストを増やさない）。 */}
                      <a className="mono" href={entry.url} target="_blank" rel="noreferrer">
                        {entry.url}
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
