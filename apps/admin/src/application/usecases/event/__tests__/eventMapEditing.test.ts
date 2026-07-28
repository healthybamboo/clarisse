import "reflect-metadata";
import {
  CausalLink,
  Confidence,
  EpistemicLabel,
  Event,
  NodePosition,
  PublishStatus,
  Slug,
  Weight,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { CausalNodeCommand } from "../../issue/newIssueCommand.ts";
import { DeleteEventLink } from "../deleteEventLink.ts";
import { DeleteEventNode } from "../deleteEventNode.ts";
import { LinkEventToFocal } from "../linkEventToFocal.ts";
import { EventMapCommandMapper } from "../mapper/eventMapCommand.mapper.ts";
import { SaveEventLink } from "../saveEventLink.ts";
import { SaveEventNode } from "../saveEventNode.ts";
import { InMemoryEventGraphRepository, sampleEvent } from "./inMemoryEventGraphRepository.ts";

function node(
  id: string,
  position: NodePosition,
  parentId: string | null = null,
): CausalNodeCommand {
  return {
    id,
    position,
    title: { en: `Node ${id}`, ja: `ノード ${id}` },
    description: { en: "", ja: "" },
    confidence: 50,
    label: EpistemicLabel.Fact,
    parentId,
    order: 0,
  };
}

function link(id: string, from: string, to: string): CausalLink {
  return new CausalLink({
    id,
    fromEventId: from,
    toEventId: to,
    weight: new Weight(0.5),
    order: 0,
  });
}

describe("事象中心の地図編集", () => {
  let graphs: InMemoryEventGraphRepository;
  let saveNode: SaveEventNode;
  let deleteNode: DeleteEventNode;
  let saveLink: SaveEventLink;
  let deleteLink: DeleteEventLink;
  let linkToFocal: LinkEventToFocal;

  beforeEach(() => {
    graphs = new InMemoryEventGraphRepository();
    graphs.events.set("focal", sampleEvent("focal"));
    const c = container.createChildContainer();
    c.register(TOKENS.EVENT_GRAPH_REPOSITORY, { useValue: graphs });
    c.register(TOKENS.EVENT_MAP_COMMAND_MAPPER, { useClass: EventMapCommandMapper });
    saveNode = c.resolve(SaveEventNode);
    deleteNode = c.resolve(DeleteEventNode);
    saveLink = c.resolve(SaveEventLink);
    deleteLink = c.resolve(DeleteEventLink);
    linkToFocal = c.resolve(LinkEventToFocal);
  });

  describe("SaveEventNode", () => {
    it("正常系: 原因ノードを足すと事象を作り 事象→焦点 のリンクを張る", async () => {
      await saveNode.execute("focal", node("n1", NodePosition.Cause));

      expect(graphs.events.get("n1")?.title.en).toBe("Node n1");
      expect(graphs.events.get("n1")?.status).toBe(PublishStatus.Draft);
      const saved = graphs.links.get("ln-n1");
      expect(saved?.fromEventId).toBe("n1");
      expect(saved?.toEventId).toBe("focal");
    });

    it("正常系: 未来ノードは 焦点→事象 のリンクになる", async () => {
      await saveNode.execute("focal", node("n2", NodePosition.Future));

      const saved = graphs.links.get("ln-n2");
      expect(saved?.fromEventId).toBe("focal");
      expect(saved?.toEventId).toBe("n2");
    });

    it("正常系: 既存事象の編集では slug と公開状態を引き継ぐ（共有事象を壊さない）", async () => {
      graphs.events.set(
        "shared",
        new Event({
          id: "shared",
          slug: new Slug("custom-slug"),
          title: { en: "Shared", ja: "共有" },
          description: { en: "", ja: "" },
          confidence: new Confidence(80),
          label: EpistemicLabel.Fact,
          status: PublishStatus.Published,
          occurredAt: "2026-01-01T00:00:00Z",
        }),
      );
      graphs.links.set("ln-shared", link("ln-shared", "shared", "focal"));

      await saveNode.execute("focal", node("shared", NodePosition.Cause));

      expect(graphs.events.get("shared")?.slug.value).toBe("custom-slug");
      expect(graphs.events.get("shared")?.status).toBe(PublishStatus.Published);
      expect(graphs.events.get("shared")?.title.en).toBe("Node shared");
    });

    it("正常系: 焦点ノード自身の保存ではリンクを作らない", async () => {
      await saveNode.execute("focal", node("focal", NodePosition.Focal));

      expect(graphs.links.size).toBe(0);
      expect(graphs.events.get("focal")?.title.en).toBe("Node focal");
    });

    it("正常系: 親を付け替えると前の親へのリンクを外す", async () => {
      await saveNode.execute("focal", node("c1", NodePosition.Cause));
      await saveNode.execute("focal", node("c2", NodePosition.Cause));

      // c2 の親を焦点 → c1 に付け替える（入れ子にする）。
      await saveNode.execute("focal", node("c2", NodePosition.Cause, "c1"));

      const saved = graphs.links.get("ln-c2");
      expect(saved?.fromEventId).toBe("c2");
      expect(saved?.toEventId).toBe("c1");
      expect([...graphs.links.values()].filter((l) => l.fromEventId === "c2")).toHaveLength(1);
    });

    it("異常系: 焦点事象が無ければ拒否する", async () => {
      await expect(saveNode.execute("missing", node("n1", NodePosition.Cause))).rejects.toThrow(
        /事象が見つかりません/,
      );
    });
  });

  describe("DeleteEventNode", () => {
    it("正常系: 地図から外してもリンクだけ消し、共有事象は残す", async () => {
      await saveNode.execute("focal", node("c1", NodePosition.Cause));

      await deleteNode.execute("focal", "c1");

      expect(graphs.links.get("ln-c1")).toBeUndefined();
      expect(graphs.events.get("c1")).toBeDefined();
    });

    it("正常系: 子は外したノードの親へ繋ぎ替える", async () => {
      await saveNode.execute("focal", node("c1", NodePosition.Cause));
      await saveNode.execute("focal", node("c2", NodePosition.Cause, "c1"));

      await deleteNode.execute("focal", "c1");

      const rewired = graphs.links.get("ln-c2");
      expect(rewired?.fromEventId).toBe("c2");
      expect(rewired?.toEventId).toBe("focal");
    });

    it("異常系: 中心の事象は外せない", async () => {
      await expect(deleteNode.execute("focal", "focal")).rejects.toThrow(/中心の事象/);
    });

    it("異常系: この地図に無い事象は拒否する", async () => {
      await expect(deleteNode.execute("focal", "unknown")).rejects.toThrow(/この地図に事象が/);
    });
  });

  describe("SaveEventLink / DeleteEventLink", () => {
    it("正常系: エッジを張ると同じ ID のリンクが保存される", async () => {
      await saveNode.execute("focal", node("c1", NodePosition.Cause));
      await saveNode.execute("focal", node("c2", NodePosition.Cause));

      await saveLink.execute("focal", { id: "e1", fromNodeId: "c2", toNodeId: "c1", weight: 0.9 });

      const saved = graphs.links.get("e1");
      expect(saved?.fromEventId).toBe("c2");
      expect(saved?.weight.value).toBe(0.9);
    });

    it("異常系: 循環するエッジは拒否する", async () => {
      await saveNode.execute("focal", node("c1", NodePosition.Cause));

      // c1 → focal は既にある。focal → c1 を足すと循環になる。
      await expect(
        saveLink.execute("focal", { id: "e1", fromNodeId: "focal", toNodeId: "c1", weight: 0.5 }),
      ).rejects.toThrow(/因果グラフの不変条件/);
    });

    it("異常系: この地図に無い事象へは張れない", async () => {
      await expect(
        saveLink.execute("focal", {
          id: "e1",
          fromNodeId: "focal",
          toNodeId: "ghost",
          weight: 0.5,
        }),
      ).rejects.toThrow(/この地図にない事象/);
    });

    it("正常系: エッジを外すとリンクだけ消える", async () => {
      await saveNode.execute("focal", node("c1", NodePosition.Cause));

      await deleteLink.execute("focal", "ln-c1");

      expect(graphs.links.get("ln-c1")).toBeUndefined();
      expect(graphs.events.get("c1")).toBeDefined();
    });

    it("異常系: この地図に無いエッジは拒否する", async () => {
      await expect(deleteLink.execute("focal", "ghost")).rejects.toThrow(/この地図にエッジが/);
    });
  });

  describe("LinkEventToFocal", () => {
    it("正常系: 既存事象を原因として 事象→焦点 で結ぶ", async () => {
      graphs.events.set("shared", sampleEvent("shared"));

      await linkToFocal.execute("focal", "shared", NodePosition.Cause);

      const saved = graphs.links.get("ln-shared");
      expect(saved?.fromEventId).toBe("shared");
      expect(saved?.toEventId).toBe("focal");
    });

    it("異常系: 既にこの地図にある事象は拒否する", async () => {
      graphs.events.set("shared", sampleEvent("shared"));
      graphs.links.set("ln-shared", link("ln-shared", "shared", "focal"));

      await expect(linkToFocal.execute("focal", "shared", NodePosition.Future)).rejects.toThrow(
        /既にこの地図/,
      );
    });

    it("異常系: 焦点そのものはリンクできない", async () => {
      await expect(linkToFocal.execute("focal", "focal", NodePosition.Cause)).rejects.toThrow(
        /焦点そのもの/,
      );
    });
  });
});
