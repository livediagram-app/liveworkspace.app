import { describe, expect, it, vi } from 'vitest';
import { badBody, createChangesetRequest, rejectionStatus, type RequestBindings } from './request';

type Op = { op: string };
type Rejection = { code: string };
type Finish = 'sketch';
type More = { font?: string; kind?: string };
type Style = { kind: 'style'; style: string };
type Bind = RequestBindings<Op, Rejection, object, Finish, More, Style>;

const bindings: Bind = {
  maxOperations: 2,
  summaryMax: 5,
  fingerprintLength: 4,
  parseEditOperations: (text, log) => {
    log('[edit-ops] parsed', { lines: 1 });
    return text === 'bad' ? { errors: [{ code: 'parse_error' }] } : { operations: [{ op: text }] };
  },
  validateEditOperations: (raw) =>
    raw.length === 0 ? { errors: [] } : { operations: raw as Op[] },
  formatRejections: (errors) => errors.map((e) => `error: ${e.code}`),
  replace: {
    sources: [
      ['template', (raw) => (typeof raw.template === 'string' ? { template: raw.template } : null)],
      ['form', (raw) => ({ form: raw.form })],
      ['elements', (raw, layout) => ({ elements: raw.elements, layout })],
    ],
    refuseFirst: (raw) => (raw.graph ? 'no graph' : null),
    noLayout: null,
    isFinish: (value): value is Finish => value === 'sketch',
    refuseBeforeName: (raw) => (raw.font === 1 ? 'bad font' : null),
    refuseAfterName: (raw, source) => (raw.kind && source !== 'elements' ? 'bad kind' : null),
    more: (raw) => ({ ...(raw.font ? { font: raw.font as string } : {}) }),
  },
  parseStyle: (raw) =>
    typeof raw === 'string' ? { kind: 'style', style: raw } : badBody('bad style'),
};
const parserOf = (over: Partial<Bind> = {}, replace: Partial<Bind['replace']> = {}) =>
  createChangesetRequest<Op, Rejection, object, Finish, More, Style>({
    ...bindings,
    ...over,
    replace: { ...bindings.replace, ...replace },
  });
const parse = (raw: unknown, over?: Partial<Bind>, replace?: Partial<Bind['replace']>) =>
  parserOf(over, replace).parseChangesetRequest(raw);
const message = (raw: unknown, over?: Partial<Bind>, replace?: Partial<Bind['replace']>) => {
  const r = parse(raw, over, replace);
  return r.ok ? 'ok' : [r.refusal.status, r.refusal.body.error, r.refusal.body.message];
};
const invalid = (text: string) => [400, 'invalid_body', text];
const template = { template: 't' };

describe('rejectionStatus', () => {
  it('tells a request the engine cannot read from one it refuses and one too large', () => {
    expect(
      ['parse_error', 'unknown_operation', 'too_large', 'target_not_found'].map(rejectionStatus),
    ).toEqual([400, 400, 413, 422]);
  });
});

describe('parseChangesetRequest', () => {
  it('takes one member, named by what the product takes', () => {
    expect(message([])).toEqual(invalid('expected a JSON object'));
    const three = invalid('send exactly one of "operations", "replace" or "style"');
    expect(message({})).toEqual(three);
    expect(message({ operations: 'a', style: 's' })).toEqual(three);
    const two = invalid('send exactly one of "operations" or "replace"');
    expect(message({ style: 's' }, { parseStyle: null })).toEqual(two);
    expect(message({ operations: 'a', style: 's' }, { parseStyle: null })).toBe('ok');
  });

  it('checks strict, then the summary, then the base, then the body', () => {
    const bad = { operations: 3, strict: 'x', summary: 4, base: 5 };
    expect(message(bad)).toEqual(invalid('"strict" must be a boolean'));
    expect(message({ ...bad, strict: true })).toEqual(invalid('"summary" must be a string'));
    expect(message({ ...bad, strict: true, summary: null })).toEqual([
      400,
      'invalid_base',
      '"base" is { rev: a non-negative integer, elements?: { <element id>: <16 hex fingerprint> } }',
    ]);
    expect(message({ operations: 3 })).toEqual(
      invalid('"operations" is an array of operation objects, or the line form as a string'),
    );
  });

  it('cleans a summary and caps it by characters', () => {
    const summary = (text: string) => {
      const r = parse({ operations: 'a', summary: text });
      return r.ok ? r.value.summary : [r.refusal.status, r.refusal.body];
    };
    expect(summary(' a\u0007b\u007f ')).toBe('ab');
    expect(summary(' \n ')).toBeNull();
    expect(summary('😀😀😀😀😀')).toBe('😀😀😀😀😀');
    expect(summary('123456')).toEqual([
      422,
      { error: 'invalid_value', message: '"summary" holds at most 5 characters', cap: 5 },
    ]);
  });

  it('reads a base, refusing any part of the wrong shape', () => {
    const base = (value: unknown) => {
      const r = parse({ operations: 'a', base: value, strict: true });
      return r.ok ? r.value : r.refusal.body.error;
    };
    expect(base(null)).toEqual({
      body: { kind: 'operations', operations: [{ op: 'a' }] },
      strict: true,
      summary: null,
    });
    expect(base({ rev: 3 })).toMatchObject({ base: { rev: 3 } });
    expect(base({ rev: 0, elements: { a: '00ff' } })).toMatchObject({
      base: { rev: 0, elements: { a: '00ff' } },
    });
    for (const wrong of [
      { rev: -1 },
      { rev: 1.5 },
      { rev: '1' },
      { rev: 1, elements: [] },
      { rev: 1, elements: { a: 1 } },
      { rev: 1, elements: { a: '00FF' } },
      { rev: 1, elements: { a: '00ff0' } },
    ])
      expect(base(wrong)).toBe('invalid_base');
  });

  it('reads operations in either form, answering an engine rejection by its first code', () => {
    const log = vi.fn();
    expect(parserOf().parseChangesetRequest({ operations: 'bad' }, log)).toEqual({
      ok: false,
      refusal: {
        status: 400,
        body: {
          error: 'parse_error',
          errors: [{ code: 'parse_error' }],
          text: 'error: parse_error',
        },
      },
    });
    expect(log).toHaveBeenCalledWith('[edit-ops] parsed', { lines: 1 });
    expect(parse({ operations: [{ op: 'x' }] })).toMatchObject({
      ok: true,
      value: { body: { operations: [{ op: 'x' }] }, strict: false },
    });
    expect(parse({ operations: [] })).toMatchObject({
      refusal: { status: 422, body: { error: 'invalid_result', text: '' } },
    });
    expect(parse({ operations: [1, 2, 3] })).toMatchObject({
      refusal: {
        status: 413,
        body: { error: 'too_large', cap: 2, message: '3 operations; the cap is 2' },
      },
    });
  });

  it('checks a replace in order: its first refusal, sources, layout, theme, finish, own, name, own', () => {
    const steps: [Record<string, unknown>, string][] = [
      [{ graph: 1 }, 'no graph'],
      [{ graph: 0, form: 1 }, '"replace" takes exactly one of template, form or elements'],
      [{ form: undefined, layout: 'x' }, '"replace.layout" is "auto" or "preserve"'],
      [{ layout: 'auto', theme: 1 }, '"replace.theme" must be a string'],
      [{ theme: 't' }, '"replace.finish" is "flexible", "professional", "sketch" or "marker"'],
      [{ finish: 'sketch' }, 'bad font'],
      [{ font: 'f' }, '"replace.name" must be a string'],
      [{ name: 'n' }, 'bad kind'],
      [{ kind: undefined }, '"replace.template" has the wrong type'],
    ];
    let raw: Record<string, unknown> = {
      template: 5,
      finish: 'x',
      font: 1,
      name: 2,
      kind: 'k',
    };
    for (const [over, text] of steps) {
      raw = { ...raw, ...over };
      expect(message({ replace: raw })).toEqual(invalid(text));
    }
    expect(message({ replace: 'x' })).toEqual(invalid('"replace" must be an object'));
    expect(message({ replace: {} })).toEqual(
      invalid('"replace" takes exactly one of template, form or elements'),
    );
    expect(message({ replace: { ...template, layout: 'auto' } }, {}, { noLayout: 'none' })).toEqual(
      invalid('none'),
    );
    expect(message({ replace: template }, {}, { noLayout: 'none' })).toBe('ok');
  });

  it('keeps what a replace names, and only that', () => {
    const body = (replace: unknown) => {
      const r = parse({ replace });
      return r.ok && r.value.body;
    };
    expect(body(template)).toEqual({ kind: 'replace', replace: template });
    expect(
      body({ elements: [], layout: 'preserve', theme: '', finish: 'sketch', name: 'N', font: 'f' }),
    ).toEqual({
      kind: 'replace',
      replace: { elements: [], layout: 'preserve' },
      theme: '',
      finish: 'sketch',
      name: 'N',
      font: 'f',
    });
  });

  it('hands a style to the product', () => {
    expect(parse({ style: 's' })).toMatchObject({ value: { body: { kind: 'style', style: 's' } } });
    expect(message({ style: 1 })).toEqual(invalid('bad style'));
  });
});
