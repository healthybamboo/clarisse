// DI トークンを 1 箇所（di 層）に全集約する。`@inject(Tokens.issueRepository)` の形で使う。
import type { IssuePublisher, IssueRepository } from "@clarisse/domain";
import type { InjectionToken } from "tsyringe";
import type { D1Config } from "../infrastructure/config/types.ts";
import type { MariaDb } from "../infrastructure/mariadb/db.ts";
import type { HealthProbe } from "../infrastructure/mariadb/healthProbe.ts";
import type { IssuesPageConfig } from "../interface/http/views/issuesPage.ts";

/**
 * DI トークンのレジストリ（ドメイン契約のトークンも infra の値も全部ここ）。
 */
export const Tokens = {
  issueRepository: Symbol("IssueRepository") as InjectionToken<IssueRepository>,
  issuePublisher: Symbol("IssuePublisher") as InjectionToken<IssuePublisher>,
  healthProbe: Symbol("HealthProbe") as InjectionToken<HealthProbe>,
  mariaDb: Symbol("MariaDb") as InjectionToken<MariaDb>,
  d1Config: Symbol("D1Config") as InjectionToken<D1Config>,
  viewConfig: Symbol("ViewConfig") as InjectionToken<IssuesPageConfig>,
  serverPort: Symbol("ServerPort") as InjectionToken<number>,
} as const;
