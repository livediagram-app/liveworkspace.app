import { describe, expect, it } from 'vitest';
import { cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  AI_DRAW_REPLY_MAX,
  AI_DRAW_TITLE_MAX,
  CHANGESET_SUMMARY_MAX,
} from '@livediagram/api-schema';
import { ENTITY_MAX_FIELDS, ENTITY_MAX_TEXT } from '@livediagram/document';
import { fieldsOf, iconOf, readAiDrawReply, rejectionCodes, replyObject } from './reader';

// The reader (blueprint ai-drawing.md "The reader"): untrusted model text read strictly, every problem said back.

const graph = {
  nodes: [
    { id: 'a', label: 'Start', shape: 'stadium' },
    { id: 'b', label: 'Do it' },
  ],
  edges: [{ from: 'a', to: 'b', label: 'go' }],
};
const reply = (body: Record<string, unknown>) =>
  JSON.stringify({ reply: 'Drew it.', summary: 'Draw flow', ...body });

describe('replyObject', () => {
  it('reads one JSON object, bare or in a code fence, and nothing else', () => {
    expect(replyObject('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(replyObject('Here: {"a":{"b":2}} done')).toEqual({ a: { b: 2 } });
    expect(replyObject('no object')).toBeNull();
    expect(replyObject('{not json}')).toBeNull();
    expect(replyObject('[1,2]')).toBeNull();
    expect(replyObject('} {')).toBeNull();
  });

  it('reads a long reply in linear time', () => {
    const long = `${'{'.repeat(50_000)}${' '.repeat(50_000)}`;
    expect(cpuMsOf(() => replyObject(long))).toBeLessThan(200);
  });
});

describe('readAiDrawReply', () => {
  it('reads a graph, keeping only the fields the engine reads, with BPMN marks aside', () => {
    const read = readAiDrawReply(
      reply({
        graph: {
          ...graph,
          style: 'flow',
          direction: 'right',
          lines: 'curved',
          title: 'Flow',
          nodes: [
            { ...graph.nodes[0], bpmn: 'start', tone: 'strong', junk: 1, c4Kind: 'nope' },
            { ...graph.nodes[1], note: 'A note', role: 'CEO', icon: 'database', group: 'g' },
          ],
          groups: [{ id: 'g', label: 'Group', members: ['b', 3] }],
          edges: [{ from: 'a', to: 'b', line: 'dashed', label: 'go' }],
        },
      }),
      true,
    );
    if (!read.ok || !('graph' in read.answer)) throw new Error(JSON.stringify(read));
    expect(read.answer.graph).toMatchObject({
      style: 'flow',
      direction: 'right',
      lines: 'curved',
      title: 'Flow',
      groups: [{ id: 'g', label: 'Group', members: ['b'] }],
      edges: [{ from: 'a', to: 'b', line: 'dashed', label: 'go' }],
    });
    expect(read.answer.graph.nodes[0]).toEqual({
      id: 'a',
      label: 'Start',
      shape: 'stadium',
      tone: 'strong',
    });
    expect(read.answer.bpmn.get('a')).toBe('start');
  });

  it("reads a create's title, cleaned and cut, and leaves it out when there is none", () => {
    const titled = readAiDrawReply(reply({ title: ' Login\nflow '.padEnd(80, 'x'), graph }), true);
    if (!titled.ok || !('graph' in titled.answer)) throw new Error(JSON.stringify(titled));
    expect(titled.answer.title).toMatch(/^Login flow x+$/);
    expect(titled.answer.title!.length).toBe(AI_DRAW_TITLE_MAX);
    const bare = readAiDrawReply(reply({ title: '  ', graph }), true);
    if (!bare.ok || !('graph' in bare.answer)) throw new Error(JSON.stringify(bare));
    expect(bare.answer).not.toHaveProperty('title');
  });

  it('reads edit operations, a string or a list of lines', () => {
    for (const ops of ['set a label="x"\nrm b', ['set a label="x"', 'rm b']]) {
      const read = readAiDrawReply(reply({ ops }), false);
      if (!read.ok || !('ops' in read.answer)) throw new Error(JSON.stringify(read));
      expect(read.answer.ops.map((o) => o.op)).toEqual(['set', 'rm']);
    }
  });

  it('never cuts an emoji in half', () => {
    const kept = 's'.repeat(CHANGESET_SUMMARY_MAX - 1);
    const read = readAiDrawReply(
      reply({ reply: 'Done', summary: `${kept}😀`, ops: 'rm a' }),
      false,
    );
    if (!read.ok) throw new Error(read.problem);
    expect(read.answer.summary).toBe(kept);
  });

  it('cleans and cuts the reply and the summary', () => {
    const read = readAiDrawReply(
      reply({ reply: `a\u0007b\n\nc ${'x'.repeat(2000)}`, summary: 's'.repeat(500), ops: 'rm a' }),
      false,
    );
    if (!read.ok) throw new Error(read.problem);
    expect(read.answer.reply.startsWith('a b c')).toBe(true);
    expect(read.answer.reply.length).toBe(AI_DRAW_REPLY_MAX);
    expect(read.answer.summary.length).toBe(CHANGESET_SUMMARY_MAX);
  });

  it('answers nothing in words when neither graph nor ops is given', () => {
    expect(readAiDrawReply(JSON.stringify({ reply: 'Already so.' }), false)).toEqual({
      ok: true,
      answer: { reply: 'Already so.', summary: '', nothing: true },
    });
  });

  it.each([
    ['not json', true, 'not one JSON object', 'not_json'],
    [JSON.stringify({ summary: 'x' }), false, 'no "graph"', 'no_answer'],
    [reply({ graph, ops: 'rm a' }), false, 'not both', 'graph_and_ops'],
    [reply({ ops: 'rm a' }), true, 'tab is empty', 'ops_on_empty'],
    [reply({ ops: 42 }), false, 'must be a string', 'ops_not_text'],
    [reply({ ops: 'frobnicate a' }), false, 'frobnicate', 'unknown_operation'],
    [reply({ ops: 'set a fill=red\nroute a round b' }), false, 'route', 'unknown_operation'],
    [reply({ ops: 'add square label=x y' }), false, 'line 1', 'parse_error'],
    [reply({ ops: [' '] }), false, 'no operation', 'ops_none'],
    [reply({ graph: { nodes: [] } }), true, 'non-empty array', 'graph_nodes'],
    [reply({ graph: { nodes: [{ label: 'x' }] } }), true, 'needs a string "id"', 'graph_node_id'],
    [
      reply({ graph: { nodes: [{ id: 'a', bpmn: 'nope' }] } }),
      true,
      'not a BPMN symbol',
      'graph_bpmn',
    ],
    [
      reply({ graph: { nodes: [{ id: 'a' }], edges: [{ from: 'a' }] } }),
      true,
      '"from" and "to"',
      'graph_edge',
    ],
    [reply({ graph: { nodes: [{ id: 'a' }], groups: [{}] } }), true, 'groups[0]', 'graph_group'],
    [reply({ graph: { nodes: [{ id: 'a' }, { id: 'a' }] } }), true, 'graph:', 'graph_engine'],
  ])('says what is wrong with %s, and its code', (text, empty, problem, code) => {
    const read = readAiDrawReply(text, empty);
    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(read.problem).toContain(problem);
    expect(read.codes).toEqual([code]);
  });

  it('logs an engine code with the operation it was on, never a word the answer made up', () => {
    expect(
      rejectionCodes([
        { code: 'unknown_field', op: 'add', details: [] },
        { code: 'unknown_operation', op: 'route', details: [] },
        { code: 'parse_error', details: [] },
      ]),
    ).toEqual(['unknown_field@add', 'unknown_operation', 'parse_error']);
  });

  it("reads an entity node's rows: names and types cleaned and cut, keys from the list, the rest dropped", () => {
    const read = readAiDrawReply(
      reply({
        graph: {
          nodes: [
            {
              id: 'order',
              label: 'Order',
              shape: 'entity',
              fields: [
                { name: '- id', type: 'UUID', key: 'pk' },
                { name: '+ total()\u0007', type: 'Money', key: 'primary' },
                { name: 'n'.repeat(200) },
                { type: 'no name' },
                'loose',
              ],
            },
            { id: 'plain', fields: 'not rows' },
            { id: 'none', fields: [{ name: ' ' }] },
          ],
        },
      }),
      true,
    );
    if (!read.ok || !('graph' in read.answer)) throw new Error('not a graph');
    const [order, plain, none] = read.answer.graph.nodes;
    expect(order!.fields).toEqual([
      { name: '- id', type: 'UUID', key: 'pk' },
      { name: '+ total()', type: 'Money' },
      { name: 'n'.repeat(ENTITY_MAX_TEXT) },
    ]);
    expect(plain).not.toHaveProperty('fields');
    expect(none).not.toHaveProperty('fields');
    expect(fieldsOf(Array.from({ length: 60 }, (_, i) => ({ name: `f${i}` }))).fields).toHaveLength(
      ENTITY_MAX_FIELDS,
    );
  });
});

describe('iconOf', () => {
  it('keeps an icon the catalogue holds, maps one it names by its words, and drops one it does not know', () => {
    expect(iconOf('mail')).toEqual({ icon: 'mail' });
    expect(iconOf('postgresql')).toEqual({ icon: 'postgres' });
    // A brand is drawn by its Brands mark; a word no icon matches never draws as the missing-icon mark.
    expect(iconOf('stripe')).toEqual({ icon: 'brand-stripe' });
    expect(iconOf('xyzzy')).toEqual({});
    expect(iconOf(undefined)).toEqual({});
  });
});
