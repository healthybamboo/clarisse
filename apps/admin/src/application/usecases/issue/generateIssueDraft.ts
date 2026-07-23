import { type Issue, NodePosition, PublishStatus } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { GeneratedCausalNode } from "../../ports/issueDraftGenerator.ts";
import type { IssueDraftGeneratorRegistry } from "../../ports/issueDraftGeneratorRegistry.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { GetAiSettings } from "../aiSettings/getAiSettings.ts";
import type { IssueGenerationCommand } from "./issueGenerationCommand.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";
import type { CausalEdgeCommand, CausalNodeCommand } from "./newIssueCommand.ts";

/**
 * AI が生成した下書きを Issue として保存するユースケース。
 *
 * どのプロバイダ・モデルを使うかは設定（{@link GetAiSettings}）が決め、ここは選ばれた生成器を呼ぶ。
 * 生成ポートは ID を持たない構造だけを返す。ID の採番・親子関係・エッジの向き（原因→注目→未来）は
 * ここで組み立て、保存前に {@link Issue.isValid} で検証する。
 * 生成物は必ず**下書き**（{@link PublishStatus.Draft}）にする — 人が見る前に配信対象にしない。
 */
@injectable()
export class GenerateIssueDraft {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY)
    private readonly registry: IssueDraftGeneratorRegistry,
    @inject(TOKENS.GET_AI_SETTINGS) private readonly settings: GetAiSettings,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  /**
   * 主題から下書きを生成して保存し、作成した Issue を返す。
   * @param command - interface 層で検証済みの生成条件（{@link IssueGenerationCommand}）。
   * @returns 作成した {@link Issue}（下書き）。
   * @throws {IssueValidationError} 生成物がドメイン不変条件を満たさない場合。
   * @throws {Error} 使えるプロバイダが無い・生成に失敗した・同じ ID の Issue が既に存在する場合。
   */
  async execute(command: IssueGenerationCommand): Promise<Issue> {
    const { effective } = await this.settings.execute();
    if (!effective) {
      throw new Error("使える AI プロバイダがありません（API キーが未設定です）。");
    }
    const generator = await this.registry.find(effective.provider);
    if (!generator) {
      throw new Error(`AI プロバイダを解決できません: ${effective.provider}`);
    }

    const draft = await generator.generate({
      model: effective.model,
      topic: command.topic,
      context: command.context,
      causeCount: command.causeCount,
      futureCount: command.futureCount,
    });

    const focalId = this.ids.next();
    const nodes: CausalNodeCommand[] = [
      {
        id: focalId,
        position: NodePosition.Focal,
        title: draft.title,
        description: draft.focal.description,
        confidence: draft.focal.confidence,
        label: draft.focal.label,
        parentId: null,
        order: 0,
        sources: draft.focal.sources,
      },
    ];
    const edges: CausalEdgeCommand[] = [];

    this.collect(draft.causes, NodePosition.Cause, focalId, nodes, edges);
    this.collect(draft.futures, NodePosition.Future, focalId, nodes, edges);

    const existing = await this.repository.findAll();
    const issue = this.inputMapper.map({
      id: command.id,
      slug: this.uniqueSlug(draft.slug, existing),
      categoryId: command.categoryId,
      title: draft.title,
      lead: draft.lead,
      status: PublishStatus.Draft,
      publishedAt: null,
      heroImageUrl: null,
      causalMap: { nodes, edges },
    });
    if (!issue.isValid()) {
      throw new IssueValidationError(issue);
    }
    if (existing.some((i) => i.id === issue.id)) {
      throw new Error(`issue already exists: ${issue.id}`);
    }
    await this.repository.save(issue);
    return issue;
  }

  /**
   * 生成された入れ子ノードを平坦なコマンド列へ展開し、親へ向かうエッジを張る。
   *
   * 因果の向きは「原因 → 注目 → 未来」。原因ノードは親（注目 or 親原因）へ向けて張り、
   * 未来ノードは親（注目 or 親未来）から自分へ向けて張る。
   * @param sources - 生成されたノード群（同じ位置づけ・同じ階層）。
   * @param position - 付与する位置づけ。
   * @param parentId - 親ノードの ID。
   * @param nodes - 追記先のノードコマンド配列。
   * @param edges - 追記先のエッジコマンド配列。
   */
  private collect(
    sources: readonly GeneratedCausalNode[],
    position: NodePosition.Cause | NodePosition.Future,
    parentId: string,
    nodes: CausalNodeCommand[],
    edges: CausalEdgeCommand[],
  ): void {
    for (const source of sources) {
      const id = this.ids.next();
      nodes.push({
        id,
        position,
        title: source.title,
        description: source.description,
        confidence: source.confidence,
        label: source.label,
        parentId,
        order: nodes.filter((n) => n.position === position).length,
        sources: source.sources,
      });
      edges.push(
        position === NodePosition.Cause
          ? { id: this.ids.next(), fromNodeId: id, toNodeId: parentId, weight: source.weight }
          : { id: this.ids.next(), fromNodeId: parentId, toNodeId: id, weight: source.weight },
      );
      this.collect(source.children, position, id, nodes, edges);
    }
  }

  /**
   * 生成された slug を許可形へ整え、既存と衝突しないよう連番を付ける。
   * @param candidate - 生成された slug 候補。
   * @param existing - 既存のイシュー（slug 衝突の判定に使う）。
   * @returns 使用可能な slug。
   */
  private uniqueSlug(candidate: string, existing: readonly Issue[]): string {
    const base =
      candidate
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "ai-draft";
    const taken = new Set(existing.map((issue) => issue.slug.value));
    if (!taken.has(base)) return base;
    for (let suffix = 2; ; suffix += 1) {
      const next = `${base}-${suffix}`;
      if (!taken.has(next)) return next;
    }
  }
}
