// DI トークンを 1 箇所（di 層）に全集約する。`@inject(TOKENS.HEALTH_PROBE)` の形で使う。
import type { InjectionToken } from "tsyringe";
import type { IssueRepository } from "../application/ports/issueRepository.ts";
import type { IssueInputMapper } from "../application/usecases/issue/mapper/issueInput.mapper.ts";
import type { MariaDb } from "../infrastructure/mariadb/db.ts";
import type { HealthProbe } from "../infrastructure/mariadb/healthProbe.ts";
import type { IssueMapper } from "../infrastructure/mariadb/mapper/issue.mapper.ts";
import type { IssueRowSetMapper } from "../infrastructure/mariadb/mapper/issueRowSet.mapper.ts";

/**
 * DI トークンのレジストリ（運用系の契約も infra の値も全部ここ）。
 */
export const TOKENS = {
  HEALTH_PROBE: Symbol("HealthProbe") as InjectionToken<HealthProbe>,
  MARIA_DB: Symbol("MariaDb") as InjectionToken<MariaDb>,
  SERVER_PORT: Symbol("ServerPort") as InjectionToken<number>,
  // Issue 集約: リポジトリ（admin-only の単一ポート）と、行↔ドメインのマッパー（DI で解決）。
  ISSUE_REPOSITORY: Symbol("IssueRepository") as InjectionToken<IssueRepository>,
  ISSUE_MAPPER: Symbol("IssueMapper") as InjectionToken<IssueMapper>,
  ISSUE_ROW_SET_MAPPER: Symbol("IssueRowSetMapper") as InjectionToken<IssueRowSetMapper>,
  // 入力DTO→ドメインの写像（ユースケースが注入）。
  ISSUE_INPUT_MAPPER: Symbol("IssueInputMapper") as InjectionToken<IssueInputMapper>,
} as const;
