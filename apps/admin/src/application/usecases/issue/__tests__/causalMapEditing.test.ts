import "reflect-metadata";
import { EpistemicLabel, type Issue, NodePosition, PublishStatus } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { CreateIssueDraft } from "../createIssueDraft.ts";
import { DeleteCausalEdge } from "../deleteCausalEdge.ts";
import { DeleteCausalNode } from "../deleteCausalNode.ts";
import type { IssueMetaCommand } from "../issueMetaCommand.ts";
import { IssueCommandMapper } from "../mapper/issueCommand.mapper.ts";
import { IssueDraftMapper } from "../mapper/issueDraft.mapper.ts";
import { IssueInputMapper } from "../mapper/issueInput.mapper.ts";
import type { CausalNodeCommand } from "../newIssueCommand.ts";
import { SaveCausalEdge } from "../saveCausalEdge.ts";
import { SaveCausalNode } from "../saveCausalNode.ts";
import { UpdateIssueMeta } from "../updateIssueMeta.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

function meta(): IssueMetaCommand {
  return {
    id: "i1",
    slug: "yen-160",
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Draft,
    publishedAt: null,
  };
}

function causeNode(id: string, parentId: string | null = null): CausalNodeCommand {
  return {
    id,
    position: NodePosition.Cause,
    title: { en: `Cause ${id}`, ja: `原因 ${id}` },
    description: { en: "", ja: "" },
    confidence: 60,
    label: EpistemicLabel.Fact,
    parentId,
    order: 0,
  };
}

describe("因果マップの部分編集ユースケース", () => {
  let repo: InMemoryIssueRepository;
  let createDraft: CreateIssueDraft;
  let updateMeta: UpdateIssueMeta;
  let saveNode: SaveCausalNode;
  let deleteNode: DeleteCausalNode;
  let saveEdge: SaveCausalEdge;
  let deleteEdge: DeleteCausalEdge;

  /**
   * 焦点ノード 1 つを持つ下書きを作る。
   * @returns 作成した Issue。
   */
  const seed = (): Promise<Issue> => createDraft.execute(meta(), "focal");

  beforeEach(() => {
    repo = new InMemoryIssueRepository();
    const c = container.createChildContainer();
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repo });
    c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });
    c.register(TOKENS.ISSUE_COMMAND_MAPPER, { useClass: IssueCommandMapper });
    c.register(TOKENS.ISSUE_DRAFT_MAPPER, { useClass: IssueDraftMapper });
    createDraft = c.resolve(CreateIssueDraft);
    updateMeta = c.resolve(UpdateIssueMeta);
    saveNode = c.resolve(SaveCausalNode);
    deleteNode = c.resolve(DeleteCausalNode);
    saveEdge = c.resolve(SaveCausalEdge);
    deleteEdge = c.resolve(DeleteCausalEdge);
  });

  describe("CreateIssueDraft", () => {
    it("正常系: 焦点ノード 1 つを持つ下書きを保存する", async () => {
      const issue = await seed();
      expect(issue.causalMap.nodes).toHaveLength(1);
      expect(issue.causalMap.nodes[0].position).toBe(NodePosition.Focal);
      expect(repo.store.size).toBe(1);
    });

    it("異常系: 同じ ID が既にあると拒否する", async () => {
      await seed();
      await expect(createDraft.execute(meta(), "focal2")).rejects.toThrow(/already exists/);
    });
  });

  describe("UpdateIssueMeta", () => {
    it("正常系: メタだけを差し替え、因果マップは保つ", async () => {
      await seed();
      await saveNode.execute("i1", causeNode("c1"));
      const updated = await updateMeta.execute({ ...meta(), slug: "yen-170" });
      expect(updated.slug.value).toBe("yen-170");
      expect(updated.causalMap.nodes).toHaveLength(2);
    });

    it("異常系: 対象が存在しないと拒否する（保存しない）", async () => {
      await expect(updateMeta.execute(meta())).rejects.toThrow(/not found/);
      expect(repo.store.size).toBe(0);
    });
  });

  describe("SaveCausalNode", () => {
    it("正常系: 新しいノードを末尾の表示順で追加する", async () => {
      await seed();
      await saveNode.execute("i1", causeNode("c1"));
      const issue = await saveNode.execute("i1", causeNode("c2"));
      const causes = issue.causalMap.nodes.filter((n) => n.position === NodePosition.Cause);
      expect(causes.map((n) => n.id)).toEqual(["c1", "c2"]);
      expect(causes.map((n) => n.order)).toEqual([0, 1]);
    });

    it("正常系: 親を指定しない原因/未来は焦点ノードにぶら下げる（reader が描画できる形にする）", async () => {
      await seed();
      const issue = await saveNode.execute("i1", causeNode("c1"));
      expect(issue.causalMap.nodes.find((n) => n.id === "c1")?.parentId).toBe("focal");
    });

    it("正常系: 親を明示したら入れ子のままにする", async () => {
      await seed();
      await saveNode.execute("i1", causeNode("c1"));
      const issue = await saveNode.execute("i1", causeNode("c2", "c1"));
      expect(issue.causalMap.nodes.find((n) => n.id === "c2")?.parentId).toBe("c1");
    });

    it("正常系: 既存 ID なら置換し、表示順は維持する", async () => {
      await seed();
      await saveNode.execute("i1", causeNode("c1"));
      await saveNode.execute("i1", causeNode("c2"));
      const issue = await saveNode.execute("i1", {
        ...causeNode("c2"),
        title: { en: "Renamed", ja: "改名" },
        order: 99,
      });
      const c2 = issue.causalMap.nodes.find((n) => n.id === "c2");
      expect(c2?.title.en).toBe("Renamed");
      expect(c2?.order).toBe(1);
      expect(issue.causalMap.nodes).toHaveLength(3);
    });

    it("異常系: 焦点ノードを 2 つにする更新は拒否する（保存しない）", async () => {
      await seed();
      await expect(
        saveNode.execute("i1", { ...causeNode("c1"), position: NodePosition.Focal }),
      ).rejects.toThrow();
      expect((await repo.findById("i1"))?.causalMap.nodes).toHaveLength(1);
    });
  });

  describe("DeleteCausalNode", () => {
    it("正常系: 子ノードを削除元の親へ繋ぎ替える", async () => {
      await seed();
      await saveNode.execute("i1", causeNode("c1"));
      await saveNode.execute("i1", causeNode("c2", "c1"));
      const issue = await deleteNode.execute("i1", "c1");
      expect(issue.causalMap.nodes.map((n) => n.id)).toEqual(["focal", "c2"]);
      // c1 は焦点ノードにぶら下がっていたので、その子 c2 も焦点ノード直下へ繰り上がる。
      expect(issue.causalMap.nodes.find((n) => n.id === "c2")?.parentId).toBe("focal");
    });

    it("正常系: 接続していたエッジも一緒に落とす", async () => {
      await seed();
      await saveNode.execute("i1", causeNode("c1"));
      await saveEdge.execute("i1", { id: "e1", fromNodeId: "c1", toNodeId: "focal", weight: 0.8 });
      const issue = await deleteNode.execute("i1", "c1");
      expect(issue.causalMap.edges).toHaveLength(0);
    });

    it("異常系: 焦点ノードは削除できない（保存しない）", async () => {
      await seed();
      await expect(deleteNode.execute("i1", "focal")).rejects.toThrow();
      expect((await repo.findById("i1"))?.causalMap.nodes).toHaveLength(1);
    });

    it("異常系: 存在しないノードは拒否する", async () => {
      await seed();
      await expect(deleteNode.execute("i1", "nope")).rejects.toThrow(/causal node not found/);
    });
  });

  describe("SaveCausalEdge / DeleteCausalEdge", () => {
    it("正常系: エッジを追加し、同じ ID なら重みを置換する", async () => {
      await seed();
      await saveNode.execute("i1", causeNode("c1"));
      await saveEdge.execute("i1", { id: "e1", fromNodeId: "c1", toNodeId: "focal", weight: 0.5 });
      const issue = await saveEdge.execute("i1", {
        id: "e1",
        fromNodeId: "c1",
        toNodeId: "focal",
        weight: 0.9,
      });
      expect(issue.causalMap.edges).toHaveLength(1);
      expect(issue.causalMap.edges[0].weight.value).toBe(0.9);
    });

    it("正常系: エッジだけを外し、ノードは残す", async () => {
      await seed();
      await saveNode.execute("i1", causeNode("c1"));
      await saveEdge.execute("i1", { id: "e1", fromNodeId: "c1", toNodeId: "focal", weight: 0.5 });
      const issue = await deleteEdge.execute("i1", "e1");
      expect(issue.causalMap.edges).toHaveLength(0);
      expect(issue.causalMap.nodes).toHaveLength(2);
    });

    it("異常系: 因果の向きに逆行するエッジは拒否する（保存しない）", async () => {
      await seed();
      await saveNode.execute("i1", causeNode("c1"));
      await expect(
        saveEdge.execute("i1", { id: "e1", fromNodeId: "focal", toNodeId: "c1", weight: 0.5 }),
      ).rejects.toThrow();
      expect((await repo.findById("i1"))?.causalMap.edges).toHaveLength(0);
    });

    it("異常系: 存在しないエッジの削除は拒否する", async () => {
      await seed();
      await expect(deleteEdge.execute("i1", "nope")).rejects.toThrow(/causal edge not found/);
    });
  });
});
