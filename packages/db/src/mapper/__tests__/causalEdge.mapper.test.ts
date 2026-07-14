import { CausalEdge, Weight } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { PCausalEdgeRow } from "../../schema/d1";
import { causalEdgeMapper } from "../causalEdge.mapper";
import { causalEdgeInsertMapper } from "../causalEdgeInsert.mapper";

describe("CausalEdgeMapper / CausalEdgeInsertMapper", () => {
  it("正常系: エッジ + 親マップID → 挿入行 → エッジ で往復し同値に戻る", () => {
    const original = new CausalEdge({
      id: "e1",
      fromNodeId: "n1",
      toNodeId: "n2",
      weight: new Weight(0.6),
    });
    const insert = causalEdgeInsertMapper.map(original, "m1");
    expect(insert.causalMapId).toBe("m1");

    const back = causalEdgeMapper.map(insert as PCausalEdgeRow);
    expect(back.id).toBe("e1");
    expect(back.fromNodeId).toBe("n1");
    expect(back.toNodeId).toBe("n2");
    expect(back.weight.value).toBe(0.6);
    expect(back.isValid()).toBe(true);
  });
});
