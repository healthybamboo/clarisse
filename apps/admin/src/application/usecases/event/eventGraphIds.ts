// 事象グラフの ID 規則（純粋）。イシュー編集の保存経路
// （infrastructure/mariadb/mapper/issueGraph.mapper.ts）と同じ規則にして、どちらの画面から編集しても
// 同じ事象・同じリンクを指すようにする。

/**
 * 事象 ID から事象 slug を決定的に作る。
 * @param eventId - 事象の ID。
 * @returns `ev-` 始まりの slug（英小文字・数字・ハイフン）。
 */
export function eventSlugFor(eventId: string): string {
  const body = eventId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `ev-${body.length > 0 ? body : "0"}`;
}

/**
 * 事象 ID から「その事象を親へ結ぶリンク」の ID を決定的に作る（1 ノード＝1 親リンク）。
 * @param eventId - 子側（親を持つ側）の事象 ID。
 * @returns `ln-` 始まりのリンク ID。
 */
export function parentLinkIdFor(eventId: string): string {
  return `ln-${eventId}`;
}
