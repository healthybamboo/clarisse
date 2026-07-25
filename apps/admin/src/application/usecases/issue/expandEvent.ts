import { type Issue, NodePosition } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { IssueDraftGeneratorRegistry } from "../../ports/issueDraftGeneratorRegistry.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { GetAiSettings } from "../aiSettings/getAiSettings.ts";
import { appendGeneratedBranch } from "./generatedCausalTree.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";
import type { CausalNodeCommand } from "./newIssueCommand.ts";

/** 焦点から見た広げる向き（原因側 or 未来側）。 */
export type ExpandDirection = NodePosition.Cause | NodePosition.Future;

/**
 * 既存の焦点事象を起点に、AI で原因/未来のノードを追加生成して因果マップへ足すユースケース。
 *
 * 新規イシューをフラットに作るのではなく、**いま中心に据えている事象を起点に広げる**
 * （設計: design/EVENT_GRAPH.md, approach B）。生成器には焦点の見出し・説明を主題として渡し、
 * 既にマップにあるノードは「繰り返さない」よう文脈で伝える。生成物は焦点直下にぶら下げ、
 * 非破壊 save で既存グラフ（共有事象）を壊さずに追記する。生成は既存の {@link GenerateIssueDraft}
 * と同じ生成器を使い、返ってきた原因/未来のうち指定した向きだけを採用する。
 */
@injectable()
export class ExpandEvent {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
    @inject(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY)
    private readonly registry: IssueDraftGeneratorRegistry,
    @inject(TOKENS.GET_AI_SETTINGS) private readonly settings: GetAiSettings,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  /**
   * 焦点事象を起点に指定方向のノードを AI 生成して保存し、更新後の Issue を返す。
   * @param issueId - 対象の Issue ID。
   * @param direction - 広げる向き（原因 or 未来）。
   * @param count - 追加生成する最上位ノード数の目安。
   * @returns 更新後の {@link Issue}。
   * @throws {Error} Issue・焦点ノードが無い、使える AI プロバイダが無い、生成に失敗した場合。
   * @throws {IssueValidationError} 更新後の Issue がドメイン不変条件を満たさない場合。
   */
  async execute(issueId: string, direction: ExpandDirection, count: number): Promise<Issue> {
    const current = await this.repository.findById(issueId);
    if (!current) {
      throw new Error(`イシューが見つかりません（id: ${issueId}）。`);
    }
    const command = this.commandMapper.map(current);
    const focal = command.causalMap.nodes.find((node) => node.position === NodePosition.Focal);
    if (!focal) {
      throw new Error("焦点ノードがありません。");
    }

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
      topic: t(focal.title, "en") || t(focal.title, "ja"),
      context: this.buildContext(command.causalMap.nodes, focal),
      // 採用しない向きは 0 件にして無駄な生成を減らす。
      causeCount: direction === NodePosition.Cause ? count : 0,
      futureCount: direction === NodePosition.Future ? count : 0,
    });

    const nodes: CausalNodeCommand[] = [...command.causalMap.nodes];
    const edges = [...command.causalMap.edges];
    const nextId = (): string => this.ids.next();
    const branch = direction === NodePosition.Cause ? draft.causes : draft.futures;
    appendGeneratedBranch(nextId, branch, direction, focal.id, nodes, edges);

    const updated = this.inputMapper.map({ ...command, causalMap: { nodes, edges } });
    if (!updated.isValid()) {
      throw new IssueValidationError(updated);
    }
    await this.repository.save(updated);
    return updated;
  }

  /**
   * 生成器へ渡す文脈を組み立てる。焦点の説明と、既にマップにあるノードの見出しを渡し、
   * 「これらを繰り返さず補完するノードを作れ」と伝える（重複生成を減らす）。
   * @param nodes - 現在の因果マップのノード群。
   * @param focal - 焦点ノード。
   * @returns 生成器へ渡す文脈文字列。
   */
  private buildContext(nodes: readonly CausalNodeCommand[], focal: CausalNodeCommand): string {
    const lines: string[] = [];
    const focalDescription = t(focal.description, "en") || t(focal.description, "ja");
    if (focalDescription) {
      lines.push(`The focal event, in more detail: ${focalDescription}`);
    }
    const existing = nodes
      .filter((node) => node.id !== focal.id)
      .map((node) => t(node.title, "en") || t(node.title, "ja"))
      .filter((title) => title.length > 0);
    if (existing.length > 0) {
      lines.push(
        `The map already contains these nodes — generate NEW ones that complement them, do not repeat:\n${existing
          .map((title) => `- ${title}`)
          .join("\n")}`,
      );
    }
    return lines.join("\n\n");
  }
}
