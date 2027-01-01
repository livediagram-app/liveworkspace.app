// The source check on its own (docs/specs/050-connected-content/blueprints/reads-and-publish.md "Publishing"): a form,
// whose read asks nothing of the index, an edit between two people's reads, and when a name may be said. What a rule
// publishes through it is publish/rule-sources.test.ts's.
import type { ConnectedContent, ConnectedReader } from '@liveworkspace/connected-content';
import type { SectionSource, Site } from '@livesites/design/site';
import { describe, expect, it } from 'vitest';
import { checkedReader, mayName, type SourceCheck } from './source-check';
import { sourceKey } from './source-key';

const form: SectionSource = {
  kind: 'form',
  app: 'liveplanner',
  itemId: 'plan',
  name: 'Bookings',
  tabId: 't',
  code: 'a'.repeat(22),
};
const deck: SectionSource = {
  kind: 'deck',
  app: 'livedocuments',
  itemId: 'deck',
  name: 'Pitch',
  show: 'slideshow',
};

/** A reader answering these versions in turn, the last one from then on. */
function reading(...versions: string[]) {
  const reads = { n: 0 };
  const read = async () => {
    const version = versions[Math.min(reads.n, versions.length - 1)]!;
    reads.n += 1;
    return { kind: 'deck', name: 'n', slides: [], version } as unknown as ConnectedContent;
  };
  return { reads, reader: { read } as unknown as ConnectedReader };
}
const check = (over: Partial<SourceCheck>): SourceCheck => ({
  author: 'user_a',
  reader: reading('1').reader,
  live: {},
  people: new Map(),
  readerOf: () => null,
  opens: async () => 'yes',
  ...over,
});

describe('a form', () => {
  const put = (by: string[]) => new Map([[sourceKey(form), by]]);

  it('is asked of the index for each person, the rule’s author too', async () => {
    const asked: string[] = [];
    const run = (answer: 'yes' | 'no' | 'unknown', by: string[]) => {
      const author = reading('1');
      const read = checkedReader(
        check({
          people: put(by),
          reader: author.reader,
          readerOf: () => reading('1').reader,
          opens: async (person, item) => {
            asked.push(`${person}:${item}`);
            return answer;
          },
        }),
      ).read(form);
      return { read, reads: author.reads };
    };
    await expect(run('yes', ['user_a', 'user_b']).read).resolves.toMatchObject({ version: '1' });
    expect(asked).toEqual(['user_a:plan', 'user_b:plan']);
    const no = run('no', ['user_a']);
    await expect(no.read).rejects.toMatchObject({ why: 'new' });
    const unknown = run('unknown', ['user_a']);
    await expect(unknown.read).rejects.toMatchObject({ why: 'unchecked' });
    expect([no.reads.n, unknown.reads.n]).toEqual([0, 0]);
  });
});

describe('two people’s reads', () => {
  const people = new Map([[sourceKey(deck), ['user_b']]]);

  it('are made again once when an edit landed between them, and refused when they still differ', async () => {
    const author = reading('2');
    const theirs = reading('1', '2').reader;
    const again = checkedReader(check({ people, reader: author.reader, readerOf: () => theirs }));
    await expect(again.read(deck)).resolves.toMatchObject({ version: '2' });
    expect(author.reads.n).toBe(2);
    const less = checkedReader(
      check({ people, reader: reading('2').reader, readerOf: () => reading('1').reader }),
    );
    await expect(less.read(deck)).rejects.toMatchObject({ why: 'new' });
  });

  it('are none when the other can’t be asked, or their read broke', async () => {
    await expect(checkedReader(check({ people })).read(deck)).rejects.toMatchObject({
      why: 'unchecked',
    });
    const broken = {
      read: () => Promise.reject(new Error('socket')),
    } as unknown as ConnectedReader;
    await expect(
      checkedReader(check({ people, readerOf: () => broken })).read(deck),
    ).rejects.toMatchObject({ why: 'unchecked' });
  });
});

describe('a name', () => {
  const site = { sections: [{ id: 's', kind: 'deck', source: deck }] } as unknown as Site;
  const says = (over: Partial<SourceCheck>) => mayName(site, 'deck', check(over));
  const people = new Map([[sourceKey(deck), ['user_b']]]);

  it('is said of what is live, or what everyone who put it there can open', async () => {
    expect(await says({ live: { [sourceKey(deck)]: [] }, opens: async () => 'no' })).toBe(true);
    expect(await says({ people })).toBe(true);
    expect(await says({ people, opens: async () => 'unknown' })).toBe(false);
    expect(await says({})).toBe(false);
    expect(await says({ people: new Map([[sourceKey(deck), ['']]]) })).toBe(false);
  });
});
