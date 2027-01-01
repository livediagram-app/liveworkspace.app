// The changeset pipeline (each product's docs/specs/024-agents/agent-changesets.md "The write path"; blueprint "The
// pipeline"): read, compile, check the base, check held, then write at the revision read. A lost race repeats once from
// the read, so the second attempt compiles against the winner's tab. A product binds its engine, its room and its own
// refusals, in the places they run.

import type { AgentCommentStamp } from '@liveworkspace/index-app';
import { changesetLog, engineLog } from '@liveworkspace/api-kit/changeset-log';
import {
  heldTargets,
  type BaseOutcome,
  type ChangesetBase,
  type HeldSelection,
  type PlanElement,
} from '@liveworkspace/api-kit/changeset-plans';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { nextOrderIndex } from '@liveworkspace/api-kit/tab-order';
import type { ChangesetFields } from '../changeset-store';
import type {
  ChangesetAuthor,
  ChangesetWrite,
  ChangesetWriteOutcome,
  ChangesetWritten,
  ItemId,
  StoredTab,
} from './write';

export const SUBMIT_ATTEMPTS = 2;
// Longer than any id an editor or agent mints, short enough to keep keys sane (CS31).
const TAB_ID_MAX = 128;

export type SubmitResult = { status: number; body: unknown };

/** Where a changeset's log lines and refusals say it was: the item under the product's own key, and the tab. */
export type Where<Noun extends string> = ItemId<Noun> & { tabId: string };

type SubmitRequest<Body> = {
  body: Body;
  base?: ChangesetBase;
  strict: boolean;
  summary: string | null;
};

/** The item itself, under the product's own name for it: `document`. */
export type Named<Noun extends string, Item> = { [K in Noun]: Item };

export type SubmitArgs<Env, Noun extends string, Item, Body, Door> = Named<Noun, Item> & {
  env: Env;
  tabId: string;
  request: SubmitRequest<Body>;
  dryRun: boolean;
  author: ChangesetAuthor;
  tokenId: string | null;
  /** What an agent's new comments are stamped with (inbox-reading.md "AI comments"); null for a person. */
  agentComments?: AgentCommentStamp | null;
  tokenName?: string | null;
  frontDoor: Door;
  waitUntil?: (promise: Promise<unknown>) => void;
};

/** What a product's engine makes of a request's body. */
export type Compiled<T> = {
  tab: T;
  results: readonly unknown[];
  targets: readonly string[];
  createdIds: readonly string[];
  warnings: readonly { code: string }[];
};

type EngineRejection = { code: string };

/** What an answer's last line says: the revision a dry run read, or what was written. */
export type FooterParts<Noun extends string> =
  | { dryRun: true; rev: number }
  | ({
      dryRun: false;
      previousRev: number;
      rev: number;
      rebasedOver: number;
      changesetId: string;
    } & ItemId<Noun>);

/** What the engine is told of the caller and the tab. */
export type CompileOptions = {
  /** What the owner has selected: what `selected` reads; null when the room was not read. */
  selected: string[] | null;
  log: ReturnType<typeof engineLog>;
};
export type ReplaceOptions<Finish> = CompileOptions & {
  tabId: string;
  name: string;
  themeId?: string;
  finish?: Finish;
};
type ReplaceOf<Body> = Extract<Body, { kind: 'replace' }>;
type EditOf<Body> = Exclude<Body, { kind: 'replace' }>;

/** What an answer, its log line and the write share about the caller. */
type AfterWork<Noun extends string, Item, T, Door> = Named<Noun, Item> & {
  author: ChangesetAuthor;
  next: T;
  stored: T | null;
  agent: boolean;
  frontDoor: Door;
  action: 'Applied' | 'Reverted';
};

export type AfterChangeset<Env, Noun extends string, Item, T, Door> = {
  run: (env: Env, w: AfterWork<Noun, Item, T, Door>) => Promise<void>;
  /** One literal emit per action in the product, so the telemetry scan can see each event. */
  telemetry: (env: Env, action: 'Conflicted' | 'Held', door: Door) => Promise<void>;
};

/** Writing a tab's own fields (its pages, writing and look) that no element op carries. */
export type FieldWrites<Env, Noun extends string, A, T, Op> = {
  /** The room ops for the fields a request changed on a tab that exists; none when it changed none. */
  opsOf: (args: A, stored: T, next: T) => Op[];
  write: (
    env: Env,
    w: ItemId<Noun> & {
      tabId: string;
      stored: StoredTab<T>;
      next: T;
      author: ChangesetAuthor;
      tokenId: string | null;
      tokenName: string | null;
    },
  ) => Promise<{ kind: 'written'; rev: number } | { kind: 'stale' } | { kind: 'too_large' }>;
  relay: (args: A, ops: Op[]) => Promise<unknown>;
};

export type SubmitBindings<
  Env,
  Noun extends string,
  Item extends { id: string },
  E extends PlanElement,
  T extends { elements: E[] },
  Body extends { kind: string },
  Door,
  A extends SubmitArgs<Env, Noun, Item, Body, Door>,
  C extends Compiled<T>,
  Err extends EngineRejection,
  Finish,
  Prepared,
  Op,
  R extends ChangesetFields,
  L extends object,
> = {
  /** What the product calls its item: its key in a request, a write and a log line (`documentId`). */
  noun: Noun;
  tabsOf: (item: Item) => readonly { orderIndex: number }[];
  readStoredTab: (env: Env, itemId: string, tabId: string) => Promise<StoredTab<T> | null>;
  lastChangesetRev: (env: Env, tabId: string) => Promise<number | null>;
  /** The selections on the tab, those of the person tagged `tag` marked `mine`; null when the room could not answer. */
  readSelections: (
    env: Env,
    itemId: string,
    tabId: string,
    tag: string,
  ) => Promise<HeldSelection[] | null>;
  checkBase: (
    base: ChangesetBase | undefined,
    stored: { elements: E[]; rev: number } | null,
    targets: readonly string[],
    created: readonly string[],
    strict: boolean,
  ) => BaseOutcome<E>;
  engineRefusal: (errors: readonly Err[]) => SubmitResult;
  formatResultLines: (results: C['results']) => string[];
  /** The answer's last line, with what it says of the lint. */
  footer: (parts: FooterParts<Noun>, lint: L) => string;
  writeChangeset: (env: Env, w: ChangesetWrite<T, Noun>) => Promise<ChangesetWriteOutcome<R>>;
  after: AfterChangeset<Env, Noun, Item, T, Door>;

  /** What the engine needs read once, before the first attempt; null for a product that reads nothing. */
  prepare: ((args: A) => Promise<Prepared>) | null;
  /** Whether this caller may not make a tab at all: answered as a tab that is not there. */
  mayNotCreateTab: (args: A) => boolean;
  /** Refuses a new tab the item has no room for. */
  newTabRefusal: (args: A, where: Where<Noun>) => SubmitResult | null;
  /** Refuses a stored tab no changeset may touch. */
  storedTabRefusal: (stored: StoredTab<T>, where: Where<Noun>) => SubmitResult | null;
  applyReplace: (
    stored: T | null,
    body: ReplaceOf<Body>,
    options: ReplaceOptions<Finish>,
  ) => C | { errors: Err[] };
  /** Any other body, on the tab it edits. */
  applyEdit: (
    stored: T,
    body: EditOf<Body>,
    options: CompileOptions,
    prepared: Prepared | null,
  ) => C | { errors: Err[] };
  /** Refuses what the compiled tab holds that this caller may not leave there (a confined grant's rules first of all). */
  compiledRefusal: (
    args: A,
    stored: StoredTab<T> | null,
    compiled: C,
    where: Where<Noun>,
  ) => Promise<SubmitResult | null>;
  /** The rules every tab write meets (CS30): migrated elements, a created tab's name capped, new comments credited to
   * the author whatever the body claimed. */
  withServerRules: (
    tab: T,
    stored: StoredTab<T> | null,
    author: ChangesetAuthor,
    agent: AgentCommentStamp | null | undefined,
  ) => T;
  /** The last of making the tab, once its rules are met; null for a product with none. */
  finishTab: ((args: A, next: T) => Promise<T>) | null;
  /** The lint of a tab as the answer carries it (`{ lint }`, or nothing), and an answer's when nothing was written. */
  lint: (tab: T, args: A, stored: StoredTab<T> | null, where: Where<Noun>) => L;
  noLint: L;
  /** What every answer says of a compiled request beyond its results. */
  answerFields: (compiled: C) => object;
  /** What the write is told of the caller beyond every product's. */
  writeFields: (args: A) => object;
  fields: FieldWrites<Env, Noun, A, T, Op> | null;
};

const refusal = (status: number, error: string, message: string): SubmitResult => ({
  status,
  body: { error, message },
});
const tooLarge = () =>
  refusal(413, 'too_large', 'the changeset or the tab it leaves is over the cap');
const answer = (body: object): SubmitResult => ({ status: 200, body });

/** The selections on a tab as a token's changeset meets them: its person's own marked, so what they hold is never held
 *  against their agent, and what somebody else selected is never `selected`. */
export const ownSelections = async <Env>(
  bind: {
    readSelections: (
      env: Env,
      itemId: string,
      tabId: string,
      tag: string,
    ) => Promise<HeldSelection[] | null>;
  },
  env: Env,
  itemId: string,
  tabId: string,
  ownerId: string,
): Promise<HeldSelection[] | null> =>
  bind.readSelections(env, itemId, tabId, await personTagFor(itemId, ownerId));

const withRev = <T extends object>(stored: StoredTab<T> | null): (T & { rev: number }) | null =>
  stored ? { ...stored.tab, rev: stored.rev } : null;

export function createChangesetSubmit<
  Env,
  Noun extends string,
  Item extends { id: string },
  E extends PlanElement,
  T extends { elements: E[] },
  Body extends { kind: string },
  Door,
  A extends SubmitArgs<Env, Noun, Item, Body, Door>,
  C extends Compiled<T>,
  Err extends EngineRejection,
  Finish,
  Prepared,
  Op,
  R extends ChangesetFields,
  L extends object,
>(bind: SubmitBindings<Env, Noun, Item, E, T, Body, Door, A, C, Err, Finish, Prepared, Op, R, L>) {
  function writtenFooter(written: ChangesetWritten, itemId: string, lint: L): string {
    const parts = {
      dryRun: false,
      previousRev: written.previousRev,
      rev: written.rev,
      rebasedOver: written.rebasedOver,
      changesetId: written.id,
      [`${bind.noun}Id`]: itemId,
    } as FooterParts<Noun>;
    return bind.footer(parts, lint);
  }

  function compile(
    args: A,
    stored: StoredTab<T> | null,
    selections: readonly HeldSelection[] | null,
    where: Where<Noun>,
    prepared: Prepared | null,
  ): C | { errors: Err[] } {
    const options: CompileOptions = {
      selected: selections
        ? selections.filter((s) => s.mine).flatMap((s) => [...s.elementIds])
        : null,
      log: engineLog(where),
    };
    const body = args.request.body;
    if (stored && body.kind !== 'replace')
      return bind.applyEdit(stored.tab, body as EditOf<Body>, options, prepared);
    const { name, theme, finish } = body as { name?: string; theme?: string; finish?: Finish };
    return bind.applyReplace(stored?.tab ?? null, body as ReplaceOf<Body>, {
      ...options,
      tabId: args.tabId,
      name: name ?? 'Tab',
      ...(theme ? { themeId: theme } : {}),
      ...(finish ? { finish } : {}),
    });
  }

  function baseRefusal(
    args: A,
    outcome: Exclude<BaseOutcome<E>, { ok: true }>,
    where: Where<Noun>,
  ): SubmitResult {
    if (outcome.status === 409 || outcome.status === 412) {
      changesetLog('info', '[changeset] conflict', {
        ...where,
        conflicts: outcome.status === 409 ? outcome.conflicts.length : 0,
        strict: args.request.strict,
      });
      if (args.tokenId)
        args.waitUntil?.(bind.after.telemetry(args.env, 'Conflicted', args.frontDoor));
    }
    const { ok: _ok, status, ...body } = outcome;
    return { status, body };
  }

  // The engine refused. When the base is behind, a conflict over what the agent read wins: that is what the agent must
  // re-read for (CS13).
  function rejected(
    args: A,
    stored: StoredTab<T> | null,
    errors: Err[],
    where: Where<Noun>,
  ): SubmitResult {
    const base = args.request.base;
    if (base && stored && base.rev < stored.rev) {
      const early = bind.checkBase(base, withRev(stored), [], [], args.request.strict);
      if (!early.ok) return baseRefusal(args, early, where);
    }
    changesetLog('info', '[changeset] rejected', {
      ...where,
      codes: errors.map((e) => e.code).join(','),
    });
    const { status, body } = bind.engineRefusal(errors);
    return { status, body };
  }

  async function submitChangeset(args: A): Promise<SubmitResult> {
    const { env, tabId, request } = args;
    const item: Item = args[bind.noun];
    const itemId = { [`${bind.noun}Id`]: item.id } as ItemId<Noun>;
    const where: Where<Noun> = { ...itemId, tabId };
    if (tabId.length > TAB_ID_MAX) {
      return refusal(422, 'invalid_value', `a tab id holds at most ${TAB_ID_MAX} characters`);
    }
    const prepared = bind.prepare ? await bind.prepare(args) : null;
    for (let attempt = 1; attempt <= SUBMIT_ATTEMPTS; attempt += 1) {
      const [stored, prevRev, selections] = await Promise.all([
        bind.readStoredTab(env, item.id, tabId),
        bind.lastChangesetRev(env, tabId),
        args.tokenId ? ownSelections(bind, env, item.id, tabId, args.author.id) : null,
      ]);
      if (!stored && (request.body.kind !== 'replace' || bind.mayNotCreateTab(args)))
        return { status: 404, body: { error: 'not_found' } };
      const closed = stored
        ? bind.storedTabRefusal(stored, where)
        : bind.newTabRefusal(args, where);
      if (closed) return closed;
      const compiled = compile(args, stored, selections, where, prepared);
      if ('errors' in compiled) return rejected(args, stored, compiled.errors, where);
      const refused = await bind.compiledRefusal(args, stored, compiled, where);
      if (refused) return refused;
      const base = bind.checkBase(
        request.base,
        withRev(stored),
        compiled.targets,
        compiled.createdIds,
        request.strict,
      );
      if (!base.ok) return baseRefusal(args, base, where);
      if (args.tokenId) {
        const held = heldTargets(compiled.targets, selections);
        if (held.length > 0) {
          changesetLog('info', '[changeset] held', { ...where, held: held.length });
          args.waitUntil?.(bind.after.telemetry(env, 'Held', args.frontDoor));
          return { status: 409, body: { error: 'elements_held', held } };
        }
      }
      const warnings = [...base.warnings, ...compiled.warnings.map((w) => w.code)];
      const lines = bind.formatResultLines(compiled.results);
      const more = bind.answerFields(compiled);
      if (args.dryRun) {
        changesetLog('info', '[changeset] dry-run', { ...where, targets: compiled.targets.length });
        const lint = bind.lint(compiled.tab, args, stored, where);
        return answer({
          dryRun: true,
          changeset: null,
          results: compiled.results,
          text: [...lines, bind.footer({ dryRun: true, rev: stored?.rev ?? 0 }, lint)].join('\n'),
          warnings,
          ...more,
          ...lint,
        });
      }
      const ruled = bind.withServerRules(compiled.tab, stored, args.author, args.agentComments);
      const next = bind.finishTab ? await bind.finishTab(args, ruled) : ruled;
      const lint = bind.lint(next, args, stored, where);
      const fieldOps = stored && bind.fields ? bind.fields.opsOf(args, stored.tab, next) : [];
      const outcome = await bind.writeChangeset(env, {
        ...itemId,
        tabId,
        stored,
        next,
        // A new tab goes one past the highest place held, not at the count (per-tab-storage.md "New tabs and the tab
        // order"): after a middle tab's delete the count is the last tab's own place.
        orderIndex: stored?.orderIndex ?? nextOrderIndex(bind.tabsOf(item)),
        author: args.author,
        tokenId: args.tokenId,
        tokenName: args.tokenName ?? null,
        ...bind.writeFields(args),
        summary: request.summary,
        baseRev: request.base?.rev ?? null,
        rebasedOver: base.rebasedOver,
        prevRev,
        results: compiled.results,
        textFor: (written) => [...lines, writtenFooter(written, item.id, lint)].join('\n'),
        revertOf: null,
      });
      if (outcome.kind === 'stale') {
        changesetLog('warn', '[changeset] lost-race', { ...where, attempt });
        continue;
      }
      if (outcome.kind === 'too_large') return tooLarge();
      if (outcome.kind === 'unchanged' && stored && bind.fields && fieldOps.length > 0) {
        // No element changed, so no changeset records the write: the tab is written as an agent's page change is.
        const w = await bind.fields.write(env, {
          ...itemId,
          tabId,
          stored,
          next,
          author: args.author,
          tokenId: args.tokenId,
          tokenName: args.tokenName ?? null,
        });
        if (w.kind === 'stale') {
          changesetLog('warn', '[changeset] lost-race', { ...where, attempt });
          continue;
        }
        if (w.kind === 'too_large') return tooLarge();
        await bind.fields.relay(args, fieldOps);
        changesetLog('info', '[changeset] tab-fields', { ...where, rev: w.rev });
        return answer({
          dryRun: false,
          changeset: null,
          results: compiled.results,
          text: [
            ...lines,
            `the tab's pages, writing and look changed (rev ${w.rev}); no element did, so no changeset was recorded`,
          ].join('\n'),
          warnings,
          ...more,
          ...lint,
        });
      }
      if (outcome.kind === 'unchanged') {
        // Nothing to write, record or relay (CS11).
        return answer({
          dryRun: false,
          changeset: null,
          results: compiled.results,
          text: [...lines, 'nothing changed'].join('\n'),
          warnings,
          ...more,
          ...bind.noLint,
        });
      }
      if (bind.fields && fieldOps.length > 0) await bind.fields.relay(args, fieldOps);
      changesetLog('info', '[changeset] applied', {
        ...where,
        changesetId: outcome.written.id,
        rev: outcome.written.rev,
        rebasedOver: outcome.written.rebasedOver,
        ...outcome.record.counts,
        agent: args.tokenId !== null,
      });
      args.waitUntil?.(
        bind.after.run(env, {
          ...({ [bind.noun]: item } as Named<Noun, Item>),
          author: args.author,
          next,
          stored: stored?.tab ?? null,
          agent: args.tokenId !== null,
          frontDoor: args.frontDoor,
          action: 'Applied',
        }),
      );
      return answer({
        dryRun: false,
        changeset: outcome.written,
        results: compiled.results,
        text: outcome.text,
        warnings,
        ...more,
        ...lint,
      });
    }
    return refusal(409, 'tab_busy', 'the tab kept changing; read it again and resubmit');
  }

  return { submitChangeset, writtenFooter };
}
