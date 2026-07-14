import { describe, expect, it } from "vitest";
import { isPublished, PublishStatus } from "../publishStatus";

describe("PublishStatus", () => {
  it("正常系: Draft / Published / Archived の 3 状態を持つ", () => {
    expect(PublishStatus.Draft).toBe("DRAFT");
    expect(PublishStatus.Published).toBe("PUBLISHED");
    expect(PublishStatus.Archived).toBe("ARCHIVED");
  });
});

describe("isPublished", () => {
  it("正常系: Published のときだけ true を返す", () => {
    expect(isPublished(PublishStatus.Published)).toBe(true);
  });

  it("異常系: Draft / Archived は false を返す（配信キャッシュに写さない）", () => {
    expect(isPublished(PublishStatus.Draft)).toBe(false);
    expect(isPublished(PublishStatus.Archived)).toBe(false);
  });
});
