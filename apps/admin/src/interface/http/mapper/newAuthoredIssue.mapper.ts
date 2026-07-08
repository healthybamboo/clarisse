import type { Mapper, NewAuthoredIssue } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { CreateIssueForm } from "../schemas/createIssue.schema.ts";

/**
 * 検証済みフォーム（snake_case）→ ドメイン入力 {@link NewAuthoredIssue}（T = NewAuthoredIssue）。
 * zod 通過後なので値は信頼して写すだけ。
 */
@injectable()
export class NewAuthoredIssueMapper implements Mapper<CreateIssueForm, NewAuthoredIssue> {
  map(form: CreateIssueForm): NewAuthoredIssue {
    return {
      slug: form.slug,
      category: form.category,
      titleEn: form.title_en,
      titleJa: form.title_ja,
      summaryEn: form.summary_en,
      summaryJa: form.summary_ja,
    };
  }
}
