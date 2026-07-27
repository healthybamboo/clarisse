// 出典 URL が実在して到達可能かを判定するポート。AI 生成が返す URL には 404 や壊れたリンクが
// 混じりうるので、採用前にここで確かめて「切れているリンク」を弾く。消費側 admin の application 層に
// 契約を置き、infrastructure（HTTP 実装）が実装する（依存性逆転）。

/**
 * URL の到達性を確かめる契約。実装は infrastructure（HTTP）に置く。
 */
export interface UrlReachabilityChecker {
  /**
   * URL が到達可能（生きているリンク）かを判定する。
   *
   * 明確に壊れている合図（DNS 解決失敗・接続不能・タイムアウト・404/410）だけを「到達不可」とし、
   * それ以外（2xx/3xx や、ボット遮断・ペイウォールを示す 401/403/405/429 など）は「到達可能」とみなす
   * （生きている記事を過剰に弾かないため、判定は寛容側に倒す）。
   * @param url - 確かめる URL。
   * @returns 到達可能なら `true`、明確に壊れていれば `false`。
   */
  isReachable(url: string): Promise<boolean>;
}
