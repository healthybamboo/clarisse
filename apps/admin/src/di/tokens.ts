// DI トークンを 1 箇所（di 層）に全集約する。`@inject(TOKENS.HEALTH_PROBE)` の形で使う。
import type { InjectionToken } from "tsyringe";
import type { FindIssueRepository } from "../application/ports/findIssueRepository.ts";
import type { MutateIssueRepository } from "../application/ports/mutateIssueRepository.ts";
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
  // Issue 集約: 読み書き分離ポート（ISP）と、行↔ドメインのマッパー（DI で解決）。
  FIND_ISSUE_REPOSITORY: Symbol("FindIssueRepository") as InjectionToken<FindIssueRepository>,
  MUTATE_ISSUE_REPOSITORY: Symbol("MutateIssueRepository") as InjectionToken<MutateIssueRepository>,
  ISSUE_MAPPER: Symbol("IssueMapper") as InjectionToken<IssueMapper>,
  ISSUE_ROW_SET_MAPPER: Symbol("IssueRowSetMapper") as InjectionToken<IssueRowSetMapper>,
} as const;
