// 記事 URL から代表画像（og:image）を引く契約。publish 時の投影だけでなく**生成時**にも使う
// （因果ノードの出典画像・中心の記事画像）ため、消費側 application 層に置く。実装は infrastructure。

/** 記事 URL から代表画像（og:image）を引く契約。 */
export interface OgImageFetcher {
  /**
   * 記事ページの og:image（無ければ twitter:image）を絶対 URL で返す。
   * @param articleUrl - 記事の URL。
   * @returns 画像の絶対 URL。取得・解析に失敗したら `null`（無理に埋めない）。
   */
  fetch(articleUrl: string): Promise<string | null>;
}
