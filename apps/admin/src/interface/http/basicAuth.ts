import type { MiddlewareHandler } from "hono";
import type { BasicAuthGuard } from "../../infrastructure/crypto/basicAuthGuard.ts";

/**
 * Basic 認証を課さないパス（前方一致）。
 *
 * **機械が叩く口を人間向けの認証で塞がない**:
 * - `/health` … k8s の readiness/liveness probe。ここを 401 にすると Pod が Ready にならず、
 *   rollout がタイムアウトして**デプロイそのものが失敗する**。
 * - `/internal/` … クラスタ内の CronJob（定期生成・ランキング更新）。共有シークレット
 *   （`SharedSecretGuard`）で既に守られており、そちらは未設定なら誰も通さない fail closed。
 */
const OPEN_PREFIXES = ["/health", "/internal/"] as const;

/**
 * パスが認証免除の対象かを判定する（純粋関数）。
 * @param path - リクエストのパス。
 * @returns 免除するなら `true`。
 */
export function isOpenPath(path: string): boolean {
  return OPEN_PREFIXES.some((prefix) => path === prefix || path.startsWith(prefix));
}

/**
 * 管理画面に Basic 認証を課す Hono ミドルウェアを作る。
 *
 * 資格情報が未設定なら素通しする（{@link BasicAuthGuard} の方針）。免除パスは
 * {@link isOpenPath} を参照。
 * @param guard - 資格情報を検証する番人。
 * @returns Hono のミドルウェア。
 */
export function basicAuth(guard: BasicAuthGuard): MiddlewareHandler {
  return async (c, next) => {
    if (isOpenPath(c.req.path) || guard.authorize(c.req.header("authorization"))) {
      return next();
    }
    return c.text("Authentication required", 401, {
      "WWW-Authenticate": 'Basic realm="clarisse-admin", charset="UTF-8"',
    });
  };
}
