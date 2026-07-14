// Node 専用: 編集元 → D1 の反映を wrangler d1 execute で行う。web(Workers) からは import しない。
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { renderInlineScript, type SqlStatement } from "../publish";

const run = promisify(execFile);

/**
 * publish 対象の D1 と wrangler 実行環境。
 * @property databaseName - wrangler の D1 データベース名（`wrangler.toml` の `database_name`）。
 * @property mode - `local`（miniflare の SQLite）/ `remote`（Cloudflare D1）。
 * @property env - `remote` のとき wrangler の `--env`（`production` / `staging`）。
 * @property cwd - wrangler を実行するディレクトリ（`wrangler.toml` と `.wrangler/state` がある場所）。
 */
export interface D1Target {
  databaseName: string;
  mode: "local" | "remote";
  env?: string;
  cwd?: string;
}

/**
 * SQL 文の列を wrangler d1 execute で D1 に一括反映する（Node 専用）。
 *
 * {@link renderInlineScript} で 1 スクリプトへ描画し、一時 `.sql` ファイル経由で `--file` 実行する。
 * admin の配信アダプタ（`D1IssuePublisher`）はここへ委譲する。
 */
export class WranglerD1Publisher {
  /**
   * SQL 文の列を D1 に反映する（依存順に並んでいる前提）。
   * @param statements - 反映する {@link SqlStatement} の列。空なら何もしない。
   * @param target - 反映先 D1 と wrangler 実行設定（{@link D1Target}）。
   * @throws {Error} wrangler 実行が失敗した場合。
   */
  async apply(statements: readonly SqlStatement[], target: D1Target): Promise<void> {
    if (statements.length === 0) {
      return;
    }
    const script = renderInlineScript(statements);
    const dir = await mkdtemp(join(tmpdir(), "clarisse-d1-"));
    const file = join(dir, "publish.sql");
    await writeFile(file, script, "utf8");
    try {
      const args = ["d1", "execute", target.databaseName];
      args.push(target.mode === "local" ? "--local" : "--remote");
      if (target.mode === "remote" && target.env) {
        args.push("--env", target.env);
      }
      args.push("--file", file, "--yes");
      await run("wrangler", args, {
        cwd: target.cwd,
        env: process.env,
        maxBuffer: 32 * 1024 * 1024,
      });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}
