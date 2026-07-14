import { CausalEdge, Weight } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { PCausalEdgeRow } from "../../schema/d1";
import { CausalEdgeMapper } from "../causalEdge.mapper";
import { CausalEdgeInsertMapper } from "../causalEdgeInsert.mapper";

const causalEdgeMapper = new CausalEdgeMapper();
const causalEdgeInsertMapper = new CausalEdgeInsertMapper();

const row: PCausalEdgeRow = {
  id: "e1",
  causalMapId: "m1",
  fromNodeId: "n1",
  toNodeId: "n2",
  weight: 0.6,
};

describe("CausalEdgeMapper (行 → ドメイン)", () => {
  it("正常系: weight を VO に復元し、from/to を写す", () => {
    const e = causalEdgeMapper.map(row);
    expect(e.weight).toBeInstanceOf(Weight);
    expect(e.weight.value).toBe(0.6);
    expect(e.fromNodeId).toBe("n1");
    expect(e.toNodeId).toBe("n2");
    expect(e.isValid()).toBe(true);
  });

  it("正常系: weight の境界（0.0・1.0）を保つ", () => {
    expect(causalEdgeMapper.map({ ...row, weight: 0 }).weight.value).toBe(0);
    expect(causalEdgeMapper.map({ ...row, weight: 1 }).weight.value).toBe(1);
  });
});

describe("CausalEdgeInsertMapper (ドメイン + 親ID → 挿入行)", () => {
  it("正常系: 第 2 ソースの causalMapId を FK 列に埋め、weight を数値へ戻す", () => {
    const edge = new CausalEdge({
      id: "e1",
      fromNodeId: "n1",
      toNodeId: "n2",
      weight: new Weight(0.6),
    });
    const insert = causalEdgeInsertMapper.map(edge, "m1");
    expect(insert).toEqual(row);
  });
});

describe("CausalEdge 往復", () => {
  it("正常系: 行 → ドメイン → 挿入行 で行に戻る", () => {
    expect(causalEdgeInsertMapper.map(causalEdgeMapper.map(row), "m1")).toEqual(row);
  });
});
