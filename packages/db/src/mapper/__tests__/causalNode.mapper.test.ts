import { CausalNode, Confidence, EpistemicLabel, NodePosition } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { PCausalNodeRow } from "../../schema/d1";
import { causalNodeMapper } from "../causalNode.mapper";
import { causalNodeInsertMapper } from "../causalNodeInsert.mapper";

function sample(): CausalNode {
  return new CausalNode({
    id: "n1",
    position: NodePosition.Cause,
    title: { en: "Rate gap", ja: "金利差" },
    description: { en: "d", ja: "説明" },
    confidence: new Confidence(78),
    label: EpistemicLabel.Fact,
    parentId: null,
    order: 2,
  });
}

describe("CausalNodeMapper / CausalNodeInsertMapper", () => {
  it("正常系: ノード + 親マップID → 挿入行 → ノード で往復し同値に戻る", () => {
    const original = sample();
    const insert = causalNodeInsertMapper.map(original, "m1");
    expect(insert.causalMapId).toBe("m1");

    const back = causalNodeMapper.map(insert as PCausalNodeRow);
    expect(back.id).toBe("n1");
    expect(back.position).toBe(NodePosition.Cause);
    expect(back.confidence.value).toBe(78);
    expect(back.label).toBe(EpistemicLabel.Fact);
    expect(back.parentId).toBeNull();
    expect(back.order).toBe(2);
    expect(back.title).toEqual({ en: "Rate gap", ja: "金利差" });
    expect(back.isValid()).toBe(true);
  });
});
