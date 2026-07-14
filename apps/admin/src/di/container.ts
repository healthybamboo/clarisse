// Composition root の配線: 設定を読み、具象アダプタと値をトークンに登録した container を返す。
// ここだけが具象（アダプタ）と env を知る。ユースケース/マッパーは @injectable なので自動解決される。
import { type DependencyContainer, container as rootContainer } from "tsyringe";
import { IssueInputMapper } from "../application/usecases/issue/mapper/issueInput.mapper.ts";
import { loadConfig } from "../infrastructure/config/loadConfig.ts";
import { createMariaDb } from "../infrastructure/mariadb/db.ts";
import { MariaDbHealthProbe } from "../infrastructure/mariadb/healthProbe.ts";
import { MariaDbIssueRepository } from "../infrastructure/mariadb/issueRepository.ts";
import { IssueMapper } from "../infrastructure/mariadb/mapper/issue.mapper.ts";
import { IssueRowSetMapper } from "../infrastructure/mariadb/mapper/issueRowSet.mapper.ts";
import { createPool } from "../infrastructure/mariadb/pool.ts";
import { TOKENS } from "./tokens.ts";

/**
 * 設定を読み込み、依存を登録した DI コンテナを構築する。
 * @returns 解決可能な子コンテナ（テストでは別途 child に fake を上書きできる）。
 */
export function buildContainer(): DependencyContainer {
  const cfg = loadConfig();
  const c = rootContainer.createChildContainer();

  // 値・ファクトリ由来（env に依存する具象）
  const pool = createPool(cfg.mariadb);
  c.register(TOKENS.MARIA_DB, { useValue: createMariaDb(pool) });
  c.register(TOKENS.SERVER_PORT, { useValue: cfg.port });

  // ポート → アダプタ
  c.register(TOKENS.HEALTH_PROBE, { useClass: MariaDbHealthProbe });

  // マッパー（定義側でインスタンス化せず DI で解決）
  c.register(TOKENS.ISSUE_MAPPER, { useClass: IssueMapper });
  c.register(TOKENS.ISSUE_ROW_SET_MAPPER, { useClass: IssueRowSetMapper });
  c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });

  // Issue 集約: リポジトリを MariaDB 実装に配線する（admin-only の単一ポート）
  c.register(TOKENS.ISSUE_REPOSITORY, { useClass: MariaDbIssueRepository });

  return c;
}
