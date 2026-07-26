import {
  deriveBucket,
  OpinionAxis,
  OpinionMap,
  PositionValue,
  PublishStatus,
  Stance,
  StanceBucket,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { IdGenerator } from "../../../ports/idGenerator.ts";
import type { OpinionMapRepository } from "../../../ports/opinionMapRepository.ts";
import type { OpinionMapEditCommand } from "../opinionMapEditCommand.ts";
import { UpdateOpinionMap } from "../updateOpinionMap.ts";

function existingStance(): Stance {
  return new Stance({
    id: "st-1",
    outletId: "o-1",
    articleId: null,
    positionValue: new PositionValue(-0.5),
    bucket: deriveBucket(new PositionValue(-0.5)),
    oneLine: { en: "old", ja: "旧" },
    sourceUrl: "https://a",
  });
}

function existingMap(): OpinionMap {
  return new OpinionMap({
    id: "om-1",
    eventId: "ev-1",
    question: { en: "old q", ja: "旧問い" },
    axis: new OpinionAxis({
      leftPole: { en: "L", ja: "是正" },
      rightPole: { en: "R", ja: "容認" },
    }),
    stances: [existingStance()],
    status: PublishStatus.Published,
  });
}

/** 保存を記録する in-memory repository。 */
function repo(initial: OpinionMap | null): {
  repository: OpinionMapRepository;
  saved: OpinionMap[];
} {
  const saved: OpinionMap[] = [];
  const repository: OpinionMapRepository = {
    findByEvent: async () => [],
    findById: async () => initial,
    save: async (m: OpinionMap) => {
      saved.push(m);
    },
    delete: async () => {},
  };
  return { repository, saved };
}

/** 決定的な ID 発番 fake。 */
function ids(seq: string[]): IdGenerator {
  let i = 0;
  return { next: () => seq[i++] ?? `id-${i}` };
}

describe("UpdateOpinionMap", () => {
  it("正常系: 論点・軸を差し替え、eventId と公開状態は据え置く", async () => {
    const { repository, saved } = repo(existingMap());
    const command: OpinionMapEditCommand = {
      id: "om-1",
      question: { en: "new q", ja: "新問い" },
      leftPole: { en: "Fix", ja: "是正" },
      rightPole: { en: "Allow", ja: "容認" },
      stances: [],
    };
    await new UpdateOpinionMap(repository, ids([])).execute(command);

    const m = saved[0];
    expect(m.question.en).toBe("new q");
    expect(m.axis.leftPole.en).toBe("Fix");
    expect(m.eventId).toBe("ev-1"); // 据え置き
    expect(m.status).toBe(PublishStatus.Published); // 編集で状態は変えない
  });

  it("正常系: 新規立場は id 採番、既存 id は保持、bucket は位置から導出", async () => {
    const { repository, saved } = repo(existingMap());
    const command: OpinionMapEditCommand = {
      id: "om-1",
      question: { en: "q", ja: "問い" },
      leftPole: { en: "L", ja: "是正" },
      rightPole: { en: "R", ja: "容認" },
      stances: [
        {
          id: "st-1",
          outletId: "o-1",
          positionValue: 0.6,
          oneLine: { en: "keep", ja: "維持" },
          sourceUrl: "https://a",
        },
        {
          id: null,
          outletId: "o-2",
          positionValue: -0.8,
          oneLine: { en: "new", ja: "新" },
          sourceUrl: "https://b",
        },
      ],
    };
    await new UpdateOpinionMap(repository, ids(["st-NEW"])).execute(command);

    const s = saved[0].stances;
    expect(s.map((x) => x.id)).toEqual(["st-1", "st-NEW"]); // 既存保持・新規採番
    expect(s[0].bucket).toBe(deriveBucket(new PositionValue(0.6)));
    expect(s[1].bucket).toBe(StanceBucket.Left); // -0.8 → 是正側
  });

  it("異常系: 対象が無ければ拒否する", async () => {
    const { repository } = repo(null);
    const command: OpinionMapEditCommand = {
      id: "missing",
      question: { en: "q", ja: "問い" },
      leftPole: { en: "L", ja: "是正" },
      rightPole: { en: "R", ja: "容認" },
      stances: [],
    };
    await expect(new UpdateOpinionMap(repository, ids([])).execute(command)).rejects.toThrow(
      /意見マップが見つかりません/,
    );
  });

  it("異常系: 位置が範囲外なら弾く（-1〜+1）", async () => {
    const { repository } = repo(existingMap());
    const command: OpinionMapEditCommand = {
      id: "om-1",
      question: { en: "q", ja: "問い" },
      leftPole: { en: "L", ja: "是正" },
      rightPole: { en: "R", ja: "容認" },
      stances: [
        {
          id: null,
          outletId: "o-1",
          positionValue: 2,
          oneLine: { en: "x", ja: "x" },
          sourceUrl: "https://a",
        },
      ],
    };
    await expect(new UpdateOpinionMap(repository, ids(["z"])).execute(command)).rejects.toThrow();
  });
});
