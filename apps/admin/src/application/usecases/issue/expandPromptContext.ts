import { t } from "@clarisse/i18n";
import type { CausalNodeCommand } from "./newIssueCommand.ts";

/**
 * 「AI で広げる」ときに生成器へ渡す文脈を組み立てる（純粋）。
 *
 * 焦点の説明と、既に地図にあるノードの見出しを渡し、「これらを繰り返さず補完するノードを作れ」と
 * 伝える（重複生成を減らす）。イシュー編集（`ExpandEvent`）と事象中心の編集（`ExpandEventMap`）で
 * 同じ文脈を使う。
 * @param nodes - 現在の地図のノード群（焦点を含む）。
 * @param focal - 焦点ノード。
 * @returns 生成器へ渡す文脈文字列。渡すものが無ければ空文字。
 */
export function buildExpandContext(
  nodes: readonly CausalNodeCommand[],
  focal: CausalNodeCommand,
): string {
  const lines: string[] = [];
  const focalDescription = t(focal.description, "en") || t(focal.description, "ja");
  if (focalDescription) {
    lines.push(`The focal event, in more detail: ${focalDescription}`);
  }
  const existing = nodes
    .filter((node) => node.id !== focal.id)
    .map((node) => t(node.title, "en") || t(node.title, "ja"))
    .filter((title) => title.length > 0);
  if (existing.length > 0) {
    lines.push(
      `The map already contains these nodes — generate NEW ones that complement them, do not repeat:\n${existing
        .map((title) => `- ${title}`)
        .join("\n")}`,
    );
  }
  return lines.join("\n\n");
}
