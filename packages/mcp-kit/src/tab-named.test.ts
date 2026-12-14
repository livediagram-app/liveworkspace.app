import { describe, expect, it } from 'vitest';
import { callOnTabNamed, tabIdNamed } from './tab-named';
import { ToolInputError } from './tool-result';

const TABS = [
  { id: 't1', name: 'Overview' },
  { id: 't2', name: 'Roadmap' },
  { id: 't3', name: 'Notes' },
  { id: 't4', name: 'notes ' },
];

describe('tabIdNamed', () => {
  it('reads an id as itself, even when a tab is named like it', () => {
    expect(tabIdNamed(TABS, 't2')).toBe('t2');
    expect(tabIdNamed([...TABS, { id: 't5', name: 't1' }], 't1')).toBe('t1');
  });

  it('reads a name one tab alone has, in any case', () => {
    expect(tabIdNamed(TABS, 'Roadmap')).toBe('t2');
    expect(tabIdNamed(TABS, ' overview ')).toBe('t1');
  });

  it('answers nothing for a name two tabs share, or one no tab has', () => {
    expect(tabIdNamed(TABS, 'Notes')).toBeUndefined();
    expect(tabIdNamed(TABS, 'Budget')).toBeUndefined();
  });
});

describe('callOnTabNamed', () => {
  const tabs = [
    { id: 't1', name: 'Plan' },
    { id: 't2', name: 'Appendix' },
  ];
  const notFound = new Error('404');
  const isNotFound = (err: unknown) => err === notFound;
  // A tab route that knows only the ids, as the api's do.
  const route = (calls: string[]) => async (id: string) => {
    calls.push(id);
    if (!tabs.some((t) => t.id === id)) throw notFound;
    return `renamed ${id}`;
  };

  it('calls once with an id, reading no tabs', async () => {
    const calls: string[] = [];
    let reads = 0;
    const done = await callOnTabNamed(
      't2',
      route(calls),
      async () => (reads++, tabs),
      'document',
      isNotFound,
    );
    expect(done).toEqual({ tabId: 't2', result: 'renamed t2' });
    expect(calls).toEqual(['t2']);
    expect(reads).toBe(0);
  });

  it('calls again with the id of the tab a name names, in any case', async () => {
    const calls: string[] = [];
    const done = await callOnTabNamed(
      'appendix',
      route(calls),
      async () => tabs,
      'document',
      isNotFound,
    );
    expect(done).toEqual({ tabId: 't2', result: 'renamed t2' });
    expect(calls).toEqual(['appendix', 't2']);
  });

  it('names the tabs when no tab has that id or name', async () => {
    const refused = callOnTabNamed('nope', route([]), async () => tabs, 'design', isNotFound);
    await expect(refused).rejects.toBeInstanceOf(ToolInputError);
    await expect(refused).rejects.toThrow(
      'No tab "nope" in this design. Tabs: Plan (t1), Appendix (t2).',
    );
  });

  it('keeps the 404 when the file cannot be read, and any other error as it is', async () => {
    const gone = async () => {
      throw new Error('gone');
    };
    await expect(callOnTabNamed('Plan', route([]), gone, 'design', isNotFound)).rejects.toBe(
      notFound,
    );
    const other = new Error('500');
    const failing = async () => {
      throw other;
    };
    await expect(
      callOnTabNamed('t1', failing, async () => tabs, 'design', isNotFound),
    ).rejects.toBe(other);
  });
});
