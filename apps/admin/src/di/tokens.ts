// DI トークンを 1 箇所（di 層）に全集約する。`@inject(Tokens.healthProbe)` の形で使う。
import type { InjectionToken } from "tsyringe";
import type { MariaDb } from "../infrastructure/mariadb/db.ts";
import type { HealthProbe } from "../infrastructure/mariadb/healthProbe.ts";

/**
 * DI トークンのレジストリ（運用系の契約も infra の値も全部ここ）。
 * 本 PR は環境セットアップにスコープを絞るため、ドメイン（issue 等）のトークンはまだ持たない。
 */
export const Tokens = {
  healthProbe: Symbol("HealthProbe") as InjectionToken<HealthProbe>,
  mariaDb: Symbol("MariaDb") as InjectionToken<MariaDb>,
  serverPort: Symbol("ServerPort") as InjectionToken<number>,
} as const;
