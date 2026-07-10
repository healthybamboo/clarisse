import { expect, test } from "@playwright/test";

// 環境回帰（本流）: admin(Hono) が起動し、編集元 MariaDB へ疎通できる（/health）ことを担保する。
test("admin /health reports MariaDB connectivity", async ({ request }) => {
  const res = await request.get("/health");
  expect(res.status()).toBe(200);
  expect((await res.json()).mariadb).toBe("ok");
});
