// A changeset request as a route receives it (each product's docs/specs/024-agents/blueprints/agent-changesets.md
// "Interfaces and contracts"), checked member by member before anything is read. Pure. A product binds its engine, its
// caps and what its `replace` and `style` take.

import type { ChangesetBase } from '@liveworkspace/api-kit/changeset-plans';
import { isRecord } from '@liveworkspace/model-core/is-record';

export type Refusal = { status: number; body: Record<string, unknown> };
type Refused = { refusal: Refusal };

export type OperationsBody<Op> = { kind: 'operations'; operations: Op[] };

export type ReplaceRequest<Replace, Finish> = {
  kind: 'replace';
  replace: Replace;
  theme?: string;
  finish?: Finish;
  name?: string;
};

export type ParsedRequest<Body> = {
  body: Body;
  base?: ChangesetBase;
  strict: boolean;
  summary: string | null;
};

export type ParseResult<Body> =
  { ok: true; value: ParsedRequest<Body> } | { ok: false; refusal: Refusal };

/** Takes the engine's parse lines (`[edit-ops] parsed`, `[edit-ops] parse-rejected`). */
export type EditLog = (
  fingerprint: string,
  fields: Readonly<Record<string, string | number | boolean>>,
) => void;

type RawBody = Record<string, unknown>;
type Layout = 'auto' | 'preserve';

export type ReplaceBindings<Replace, Finish, More> = {
  /** Each source and how it reads: null for the wrong type. The engine checks its shape, naming what is wrong. */
  sources: readonly (readonly [
    name: string,
    read: (raw: RawBody, layout: Layout | undefined) => Replace | null,
  ])[];
  /** The message refusing a body before its sources are counted, or null. */
  refuseFirst: (raw: RawBody) => string | null;
  /** The message refusing any `layout`; null for a product that takes "auto" and "preserve". */
  noLayout: string | null;
  isFinish: (value: unknown) => value is Finish;
  /** The message refusing the product's own fields, checked between `finish` and `name`, and after `name`. */
  refuseBeforeName: (raw: RawBody) => string | null;
  refuseAfterName: (raw: RawBody, source: string) => string | null;
  /** The product's own fields, once nothing refused them. */
  more: (raw: RawBody) => More;
};

export type RequestBindings<
  Op,
  Rejection extends { code: string },
  Replace,
  Finish,
  More,
  Style,
> = {
  maxOperations: number;
  summaryMax: number;
  fingerprintLength: number;
  parseEditOperations: (
    text: string,
    log: EditLog,
  ) => { operations: Op[] } | { errors: Rejection[] };
  validateEditOperations: (
    raw: readonly unknown[],
  ) => { operations: Op[] } | { errors: Rejection[] };
  formatRejections: (errors: readonly Rejection[]) => string[];
  replace: ReplaceBindings<Replace, Finish, More>;
  /** Reads a `style` body; null for a product whose changesets restyle nothing, where the member is not one. */
  parseStyle: ((raw: unknown) => Style | Refused) | null;
};

/** The HTTP status of an engine rejection (CS9). */
export function rejectionStatus(code: string): number {
  if (code === 'parse_error' || code === 'unknown_operation') return 400;
  if (code === 'too_large') return 413;
  return 422;
}

export const badBody = (message: string): Refused => ({
  refusal: { status: 400, body: { error: 'invalid_body', message } },
});

export function createChangesetRequest<
  Op,
  Rejection extends { code: string },
  Replace,
  Finish,
  More extends object,
  Style extends { kind: string },
>(bind: RequestBindings<Op, Rejection, Replace, Finish, More, Style>) {
  type Body = OperationsBody<Op> | (ReplaceRequest<Replace, Finish> & More) | Style;
  const fingerprint = new RegExp(`^[0-9a-f]{${bind.fingerprintLength}}$`);
  const sourceNames = bind.replace.sources.map(([name]) => name);

  /** The refusal for an engine rejection: the first code names the error, the formatter's text says why and what to
   * do. */
  function engineRefusal(errors: readonly Rejection[]): Refusal {
    const code = errors[0]?.code ?? 'invalid_result';
    return {
      status: rejectionStatus(code),
      body: { error: code, errors, text: bind.formatRejections(errors).join('\n') },
    };
  }

  function parseChangesetRequest(raw: unknown, log: EditLog = () => {}): ParseResult<Body> {
    if (!isRecord(raw)) return refuse(badBody('expected a JSON object'));
    const hasOps = raw.operations !== undefined;
    const hasReplace = raw.replace !== undefined;
    const hasStyle = bind.parseStyle !== null && raw.style !== undefined;
    if (Number(hasOps) + Number(hasReplace) + Number(hasStyle) !== 1) {
      return refuse(
        badBody(
          bind.parseStyle
            ? 'send exactly one of "operations", "replace" or "style"'
            : 'send exactly one of "operations" or "replace"',
        ),
      );
    }
    const strict = raw.strict === true;
    if (raw.strict !== undefined && typeof raw.strict !== 'boolean') {
      return refuse(badBody('"strict" must be a boolean'));
    }
    const summary = parseSummary(raw.summary);
    if ('refusal' in summary) return refuse(summary);
    const base = parseBase(raw.base);
    if (base === 'invalid') {
      return refuse({
        refusal: {
          status: 400,
          body: {
            error: 'invalid_base',
            message:
              '"base" is { rev: a non-negative integer, elements?: { <element id>: <16 hex fingerprint> } }',
          },
        },
      });
    }
    const body = hasOps
      ? parseOperations(raw.operations, log)
      : hasReplace
        ? parseReplace(raw.replace)
        : bind.parseStyle!(raw.style);
    if ('refusal' in body) return refuse(body);
    return { ok: true, value: { body, ...(base ? { base } : {}), strict, summary: summary.text } };
  }

  // The operations in either form: a string of lines (the line form, JSON objects allowed on a line) or
  // an array of operation objects.
  function parseOperations(raw: unknown, log: EditLog): OperationsBody<Op> | Refused {
    if (typeof raw === 'string') {
      const parsed = bind.parseEditOperations(raw, log);
      if ('errors' in parsed) return { refusal: engineRefusal(parsed.errors) };
      return { kind: 'operations', operations: parsed.operations };
    }
    if (!Array.isArray(raw)) {
      return badBody('"operations" is an array of operation objects, or the line form as a string');
    }
    if (raw.length > bind.maxOperations) {
      return {
        refusal: {
          status: 413,
          body: {
            error: 'too_large',
            cap: bind.maxOperations,
            message: `${raw.length} operations; the cap is ${bind.maxOperations}`,
          },
        },
      };
    }
    const parsed = bind.validateEditOperations(raw);
    if ('errors' in parsed) return { refusal: engineRefusal(parsed.errors) };
    return { kind: 'operations', operations: parsed.operations };
  }

  function parseReplace(raw: unknown): (ReplaceRequest<Replace, Finish> & More) | Refused {
    const { replace: r } = bind;
    if (!isRecord(raw)) return badBody('"replace" must be an object');
    const first = r.refuseFirst(raw);
    if (first) return badBody(first);
    const [source, ...others] = r.sources.filter(([name]) => raw[name] !== undefined);
    if (!source || others.length > 0) {
      return badBody(`"replace" takes exactly one of ${listOf(sourceNames)}`);
    }
    if (raw.layout !== undefined && r.noLayout) return badBody(r.noLayout);
    if (raw.layout !== undefined && raw.layout !== 'auto' && raw.layout !== 'preserve')
      return badBody('"replace.layout" is "auto" or "preserve"');
    if (raw.theme !== undefined && typeof raw.theme !== 'string')
      return badBody('"replace.theme" must be a string');
    if (raw.finish !== undefined && !r.isFinish(raw.finish))
      return badBody('"replace.finish" is "flexible", "professional", "sketch" or "marker"');
    const before = r.refuseBeforeName(raw);
    if (before) return badBody(before);
    if (raw.name !== undefined && typeof raw.name !== 'string')
      return badBody('"replace.name" must be a string');
    const [name, read] = source;
    const after = r.refuseAfterName(raw, name);
    if (after) return badBody(after);
    const replace = read(raw, raw.layout as Layout | undefined);
    if (!replace) return badBody(`"replace.${name}" has the wrong type`);
    return {
      kind: 'replace',
      replace,
      ...(raw.theme !== undefined ? { theme: raw.theme } : {}),
      ...(raw.finish !== undefined ? { finish: raw.finish as Finish } : {}),
      ...(raw.name !== undefined ? { name: raw.name } : {}),
      ...r.more(raw),
    } as ReplaceRequest<Replace, Finish> & More;
  }

  function parseSummary(raw: unknown): { text: string | null } | Refused {
    if (raw === undefined || raw === null) return { text: null };
    if (typeof raw !== 'string') return badBody('"summary" must be a string');
    const clean = withoutControls(raw).trim();
    if ([...clean].length > bind.summaryMax) {
      return {
        refusal: {
          status: 422,
          body: {
            error: 'invalid_value',
            message: `"summary" holds at most ${bind.summaryMax} characters`,
            cap: bind.summaryMax,
          },
        },
      };
    }
    return { text: clean || null };
  }

  function parseBase(raw: unknown): ChangesetBase | undefined | 'invalid' {
    if (raw === undefined || raw === null) return undefined;
    if (!isRecord(raw) || !isRevision(raw.rev)) return 'invalid';
    if (raw.elements === undefined) return { rev: raw.rev };
    if (!isRecord(raw.elements)) return 'invalid';
    const elements: Record<string, string> = {};
    for (const [id, fp] of Object.entries(raw.elements)) {
      if (typeof fp !== 'string' || !fingerprint.test(fp)) return 'invalid';
      elements[id] = fp;
    }
    return { rev: raw.rev, elements };
  }

  return { engineRefusal, parseChangesetRequest };
}

const refuse = ({ refusal }: Refused): { ok: false; refusal: Refusal } => ({ ok: false, refusal });

const listOf = (names: readonly string[]) =>
  `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;

// C0 controls and DEL, removed from a summary (CS10).
function withoutControls(text: string): string {
  return [...text]
    .filter((ch) => {
      const code = ch.codePointAt(0)!;
      return code >= 0x20 && code !== 0x7f;
    })
    .join('');
}

function isRevision(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
