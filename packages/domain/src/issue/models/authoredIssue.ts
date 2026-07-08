// admin が編集する“素の”イシュー（編集元の論理表現）。DB や HTTP を知らない純粋なドメイン。
// 配信ドメイン（Issue）へは infrastructure の Mapper で写す。
import { isValidSlug } from "../../valueObject/slug";

/**
 * admin が編集する“素の”イシュー（編集元の論理表現）。
 *
 * i18n はロケール別フィールドで保持し、配信時に {@link Issue}（`I18nText`）へ畳む。
 * 時刻は文字列で、MariaDB の "YYYY-MM-DD HH:MM:SS" または ISO 8601。
 * @property id 採番済みの一意 ID（UUID）。
 * @property slug URL 用の一意な識別子（{@link isValidSlug} を満たす）。
 * @property category カテゴリ slug（配信時に `cat-<slug>` の id へ写す）。
 * @property titleEn 見出し（英語）。
 * @property titleJa 見出し（日本語）。
 * @property summaryEn 要約（英語・任意）。
 * @property summaryJa 要約（日本語・任意）。
 * @property publishedAt 公開時刻（文字列）。
 * @property updatedAt 最終更新時刻（文字列）。
 * @property createdAt 作成時刻（文字列）。
 */
export interface AuthoredIssue {
  id: string;
  slug: string;
  category: string;
  titleEn: string;
  titleJa: string;
  summaryEn: string | null;
  summaryJa: string | null;
  publishedAt: string;
  updatedAt: string;
  createdAt: string;
}

/**
 * {@link AuthoredIssue} の新規作成入力（`id`・時刻はリポジトリが付与する）。
 * @property slug URL 用の一意な識別子（{@link isValidSlug} を満たす必要がある）。
 * @property category カテゴリ slug。
 * @property titleEn 見出し（英語・必須）。
 * @property titleJa 見出し（日本語・必須）。
 * @property summaryEn 要約（英語・任意）。
 * @property summaryJa 要約（日本語・任意）。
 */
export interface NewAuthoredIssue {
  slug: string;
  category: string;
  titleEn: string;
  titleJa: string;
  summaryEn: string | null;
  summaryJa: string | null;
}

/**
 * ドメイン不変条件の違反（{@link assertValidNewIssue} が投げる）。
 */
export class IssueValidationError extends Error {
  override name = "IssueValidationError";
}

/**
 * {@link NewAuthoredIssue} の不変条件を検証する。
 *
 * 形・必須の検証は境界（zod）で済ませ、ここでは**ドメイン固有ルール**（slug の許可形など）を守る。
 * @param input - 境界で検証済みの新規入力。
 * @throws {IssueValidationError} slug が {@link isValidSlug} を満たさない、または必須項目
 *   （title EN/JA・category）が空の場合。
 */
export function assertValidNewIssue(input: NewAuthoredIssue): void {
  if (!isValidSlug(input.slug)) {
    throw new IssueValidationError("slug は英小文字・数字・ハイフンのみ。");
  }
  if (!input.titleEn.trim() || !input.titleJa.trim()) {
    throw new IssueValidationError("title (EN/JA) は必須です。");
  }
  if (!input.category.trim()) {
    throw new IssueValidationError("category は必須です。");
  }
}
