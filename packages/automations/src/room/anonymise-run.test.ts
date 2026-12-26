import { ANONYMISED_NAME } from '@liveworkspace/index-app';
import { describe, expect, it } from 'vitest';
import { anonymiseRun } from './anonymise-run';

const CLOSED = { id: 'deleted', name: ANONYMISED_NAME, color: '#94a3b8' };
const of = (text: string, ids: readonly string[]) => anonymiseRun(text, ids, CLOSED);

describe('anonymiseRun', () => {
  it('renames the person as whole words only, never letters inside another word or a longer name', () => {
    const run = {
      steps: [
        { kind: 'trigger', text: 'Al moved it', by: { id: 'h1', name: 'Al' } },
        { text: 'Assign Al' },
        { text: 'Already assigned Alan, not Al.' },
        { text: 'Mention (Al) and Al-Smith' },
      ],
    };
    const out = of(JSON.stringify(run), ['h1']);
    expect(out.changed).toBe(true);
    expect((JSON.parse(out.value) as typeof run).steps.map((l) => l.text)).toEqual([
      `${ANONYMISED_NAME} moved it`,
      `Assign ${ANONYMISED_NAME}`,
      `Already assigned Alan, not ${ANONYMISED_NAME}.`,
      `Mention (${ANONYMISED_NAME}) and ${ANONYMISED_NAME}-Smith`,
    ]);
    // Two names of theirs (as a guest, then signed in): the longer goes whole.
    const both = {
      steps: [
        { text: 'Al joined', by: { id: 'h1', name: 'Al' } },
        { text: 'Al Okafor moved it', by: { id: 'h2', name: 'Al Okafor' } },
      ],
    };
    const two = JSON.parse(of(JSON.stringify(both), ['h1', 'h2']).value) as typeof both;
    expect(two.steps[1]!.text).toBe(`${ANONYMISED_NAME} moved it`);
    // A name with characters a pattern reads specially is matched as written.
    const odd = of(
      JSON.stringify({ steps: [{ text: 'J. (Jo) moved it', by: { id: 'h1', name: 'J. (Jo)' } }] }),
      ['h1'],
    );
    expect((JSON.parse(odd.value) as typeof run).steps[0]!.text).toBe(
      `${ANONYMISED_NAME} moved it`,
    );
  });

  it('leaves a run it cannot read, or one with no line of theirs, as it is', () => {
    for (const text of ['{not json h1', '{"id": "h1"}', '{"steps": [null, {"text": "h1"}]}'])
      expect(of(text, ['h1'])).toEqual({ value: text, changed: false });
    expect(of('{"steps": []}', ['h1'])).toEqual({
      value: '{"steps": []}',
      changed: false,
    });
    // A line of theirs with no name, beside lines with no text to rename.
    const odd = of('{"steps": [null, {"by": {"id": "h1"}}, {"text": 5}]}', ['h1']);
    expect(JSON.parse(odd.value)).toEqual({
      steps: [
        null,
        { by: { id: 'deleted', name: ANONYMISED_NAME, color: '#94a3b8' } },
        { text: 5 },
      ],
    });
  });
});
