// D1 への書き込み（publish）を @clarisse/db に集約した抽象。Node 専用（child_process/wrangler）。
// admin はこれを使うだけ。web(Workers) はこの node サブパスを import しない。
import { execFile } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { AuthoredIssue } from "@clarisse/domain";
import { publishPayloadMapper } from "../mapper/publishPayloadMapper";
import { renderInlineScript } from "./inline";
import { buildPublishStatements } from "./statements";

const execFileP = promisify(execFile);

/**
 * D1 publish の送出設定。
 * @property target 送出先（local=共有ローカル D1 / remote=本番・ステージング D1）。
 * @property wranglerEnv remote 時の wrangler 環境名。
 * @property database 対象 D1 のデータベース名。
 * @property cwd wrangler を実行するディレクトリ（wrangler.toml とローカル state を持つ場所）。
 */
export interface D1PublishConfig {
  target: "local" | "remote";
  wranglerEnv: string;
  database: string;
  cwd: string;
}

/**
 * authored issue を D1 へ upsert する publisher。ペイロード写像→SQL 組み立て→wrangler 実行までを担う。
 */
export class WranglerD1Publisher {
  constructor(private readonly cfg: D1PublishConfig) {}

  /**
   * authored issue 群を配信ペイロードへ写し、D1 へ upsert する。
   * @param issues - 公開対象の {@link AuthoredIssue}。
   * @returns 公開した件数。
   */
  async publish(issues: AuthoredIssue[]): Promise<number> {
    if (issues.length === 0) return 0;
    const sql = renderInlineScript(buildPublishStatements(publishPayloadMapper.map(issues)));
    await this.execute(sql);
    return issues.length;
  }

  /**
   * リテラル SQL を wrangler d1 execute で D1 に適用する（local=--local / remote=--remote）。
   * @param sql - 実行するリテラル SQL スクリプト。
   * @returns 実行完了の Promise。
   */
  private async execute(sql: string): Promise<void> {
    const dir = await mkdtemp(join(tmpdir(), "clarisse-publish-"));
    const file = join(dir, "publish.sql");
    await writeFile(file, sql, "utf8");

    const args = ["d1", "execute", this.cfg.database];
    if (this.cfg.target === "remote") args.push("--remote", "--env", this.cfg.wranglerEnv, "--yes");
    else args.push("--local");
    args.push("--file", file);

    // pnpm に依存せず cwd の .bin から wrangler を直接叩く（コンテナでも動く）。
    const bin = join(this.cfg.cwd, "node_modules", ".bin", "wrangler");
    await execFileP(bin, args, { cwd: this.cfg.cwd, env: process.env });
  }
}
