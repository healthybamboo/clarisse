import type { DomainObject } from "../../kernel";
import type { CausalLink } from "./causalLink";
import type { Event } from "./event";
import { EventDirection } from "./eventDirection";

/**
 * {@link EventGraph} の不変条件違反の種別。
 *
 * - `dangling-link` … リンクの from/to が存在しない事象を指す
 * - `self-loop` … リンクの from と to が同じ事象
 * - `duplicate-link` … 同じ端点・同じ向きのリンクが 2 本以上ある
 * - `cycle` … リンクが循環している（DAG でない）
 * - `invalid-event` … 事象自身の不変条件（{@link Event.isValid}）に違反
 * - `invalid-link` … リンク自身の不変条件（{@link CausalLink.isValid}）に違反
 */
export type EventGraphViolationCode =
  | "dangling-link"
  | "self-loop"
  | "duplicate-link"
  | "cycle"
  | "invalid-event"
  | "invalid-link";

/**
 * {@link EventGraph} の不変条件違反 1 件。
 * @property code - 違反の種別（{@link EventGraphViolationCode}）。
 * @property detail - 具体的な違反内容（対象の ID など）。
 */
export interface EventGraphViolation {
  code: EventGraphViolationCode;
  detail: string;
}

/**
 * 焦点から一方向へたどった結果の枝（表示用のスパニング木の節）。
 * @property event - この節の {@link Event}。
 * @property weight - 親（焦点側）とを結ぶリンクの強さ（0.0–1.0）。
 * @property depth - 焦点からの距離（焦点の直下が 1）。
 * @property children - さらに先の枝。
 */
export interface EventBranch {
  event: Event;
  weight: number;
  depth: number;
  children: EventBranch[];
}

/**
 * 事象とリンクからなる因果グラフ（DAG）。
 *
 * 特定のトピックに属さない**共有のグラフ**で、任意の事象を中心に据えられる。原因/未来は
 * 中心からリンクをどちら向きにたどるかで決まる（{@link branches}）。ID を持たない構造なので
 * {@link DomainObject} を直接実装する。
 */
export class EventGraph implements DomainObject {
  /** 事象集合（{@link Event}）。 */
  readonly events: readonly Event[];
  /** 有向リンク集合（{@link CausalLink}）。 */
  readonly links: readonly CausalLink[];

  /**
   * @param params - 生成パラメータ。
   * @param params.events - 事象集合。
   * @param params.links - 有向リンク集合。
   */
  constructor(params: { events: readonly Event[]; links: readonly CausalLink[] }) {
    this.events = params.events;
    this.links = params.links;
  }

  /**
   * すべての不変条件を満たすかを判定する。
   * @returns 違反が 1 件も無ければ `true`。
   */
  isValid(): boolean {
    return this.validate().length === 0;
  }

  /**
   * 不変条件違反をすべて収集して返す（admin の保存/publish 失敗理由の提示に使う）。
   *
   * 検査内容：リンクの from・to が実在する事象（dangling 禁止）／自己ループ禁止／同じ端点の
   * 重複リンク禁止／循環禁止（DAG）／各事象・リンク自身の妥当性。
   * @returns 違反の一覧。1 件も無ければ空配列。
   */
  validate(): EventGraphViolation[] {
    const violations: EventGraphViolation[] = [];
    const byId = new Map(this.events.map((event) => [event.id, event]));

    for (const event of this.events) {
      if (!event.isValid()) {
        violations.push({ code: "invalid-event", detail: event.id });
      }
    }

    const seenPairs = new Set<string>();
    for (const link of this.links) {
      if (!link.isValid()) {
        violations.push({ code: "invalid-link", detail: link.id });
      }
      if (link.fromEventId === link.toEventId) {
        violations.push({ code: "self-loop", detail: link.id });
        continue;
      }
      if (!byId.has(link.fromEventId) || !byId.has(link.toEventId)) {
        violations.push({
          code: "dangling-link",
          detail: `${link.id}: ${link.fromEventId} -> ${link.toEventId}`,
        });
        continue;
      }
      const pair = `${link.fromEventId}->${link.toEventId}`;
      if (seenPairs.has(pair)) {
        violations.push({ code: "duplicate-link", detail: pair });
      }
      seenPairs.add(pair);
    }

    for (const cycle of this.findCycles()) {
      violations.push({ code: "cycle", detail: cycle });
    }
    return violations;
  }

  /**
   * ID から事象を引く。
   * @param eventId - 事象の ID。
   * @returns 見つかった {@link Event}。無ければ `null`。
   */
  findEvent(eventId: string): Event | null {
    return this.events.find((event) => event.id === eventId) ?? null;
  }

  /**
   * 焦点から一方向へたどったスパニング木を返す（表示用）。
   *
   * 同じ事象は 1 度しか現れない（最短経路側を採用）。同じ親から伸びる枝は
   * {@link CausalLink.order} 昇順、同順なら重み降順に並ぶ。
   * @param focalEventId - 中心に据える事象の ID。
   * @param direction - たどる向き（{@link EventDirection}）。
   * @param maxDepth - たどる深さの上限（焦点の直下が 1）。1 未満なら空配列。
   * @returns 焦点の直下から始まる枝の配列。焦点が存在しなければ空配列。
   */
  branches(
    focalEventId: string,
    direction: EventDirection,
    maxDepth: number,
  ): readonly EventBranch[] {
    if (this.findEvent(focalEventId) === null || maxDepth < 1) return [];
    const visited = new Set<string>([focalEventId]);

    const walk = (eventId: string, depth: number): EventBranch[] => {
      if (depth > maxDepth) return [];
      const branches: EventBranch[] = [];
      for (const link of this.linksFrom(eventId, direction)) {
        const nextId = direction === EventDirection.Cause ? link.fromEventId : link.toEventId;
        if (visited.has(nextId)) continue;
        const next = this.findEvent(nextId);
        if (next === null) continue;
        visited.add(nextId);
        branches.push({
          event: next,
          weight: link.weight.value,
          depth,
          children: walk(nextId, depth + 1),
        });
      }
      return branches;
    };
    return walk(focalEventId, 1);
  }

  /**
   * ある事象から指定の向きへ出るリンクを表示順に返す。
   * @param eventId - 起点の事象 ID。
   * @param direction - たどる向き。原因なら「その事象を結果とするリンク」。
   * @returns 表示順（order 昇順・重み降順）に並べたリンク。
   */
  private linksFrom(eventId: string, direction: EventDirection): CausalLink[] {
    const matches = this.links.filter((link) =>
      direction === EventDirection.Cause
        ? link.toEventId === eventId
        : link.fromEventId === eventId,
    );
    return matches.sort((a, b) => a.order - b.order || b.weight.value - a.weight.value);
  }

  /**
   * 循環を検出する（DFS の再帰スタックで後退辺を探す）。
   * @returns 循環を表す文字列（`a -> b -> a`）の配列。
   */
  private findCycles(): string[] {
    const outgoing = new Map<string, string[]>();
    for (const link of this.links) {
      const list = outgoing.get(link.fromEventId) ?? [];
      list.push(link.toEventId);
      outgoing.set(link.fromEventId, list);
    }
    const done = new Set<string>();
    const stack: string[] = [];
    const onStack = new Set<string>();
    const cycles: string[] = [];

    const visit = (eventId: string): void => {
      if (done.has(eventId)) return;
      if (onStack.has(eventId)) {
        const from = stack.indexOf(eventId);
        cycles.push([...stack.slice(from), eventId].join(" -> "));
        return;
      }
      onStack.add(eventId);
      stack.push(eventId);
      for (const next of outgoing.get(eventId) ?? []) {
        visit(next);
      }
      stack.pop();
      onStack.delete(eventId);
      done.add(eventId);
    };

    for (const event of this.events) visit(event.id);
    return cycles;
  }
}
