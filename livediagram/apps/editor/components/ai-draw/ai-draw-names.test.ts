import { describe, expect, it } from 'vitest';
import { namedLines, namesToGive, namesToRestore } from './ai-draw-names';

// The names a written create gives (docs/specs/024-agents/ai-drawing.md "Naming"): only default names, never a
// person's, and Undo puts back only what still reads as given.

describe('namesToGive', () => {
  it('names an untitled canvas and a default tab after the title', () => {
    expect(
      namesToGive({ title: 'Login Flow', documentName: 'Untitled canvas', tabName: 'Tab 3' }),
    ).toEqual({
      document: { from: 'Untitled canvas', to: 'Login Flow' },
      tab: { from: 'Tab 3', to: 'Login Flow' },
    });
    expect(
      namesToGive({ title: 'Login Flow', documentName: 'Untitled diagram', tabName: 'Tab 1' })
        .document,
    ).toEqual({ from: 'Untitled diagram', to: 'Login Flow' });
  });

  it("never replaces a person's name, a connected tab's, or anything without a title", () => {
    expect(
      namesToGive({ title: 'Login Flow', documentName: 'Roadmap', tabName: 'Payments' }),
    ).toEqual({});
    // A tab named by an earlier draw is no longer a default: a second draw leaves it.
    expect(
      namesToGive({ title: 'Other', documentName: 'Login Flow', tabName: 'Login Flow' }),
    ).toEqual({});
    expect(
      namesToGive({ title: 'Login Flow', documentName: 'Untitled canvas', tabName: null }),
    ).toEqual({ document: { from: 'Untitled canvas', to: 'Login Flow' } });
    expect(
      namesToGive({ title: undefined, documentName: 'Untitled canvas', tabName: 'Tab 1' }),
    ).toEqual({});
    expect(
      namesToGive({ title: '   ', documentName: 'Untitled canvas', tabName: 'Tab 1' }),
    ).toEqual({});
    expect(namesToGive({ title: 'Tab 1', documentName: 'Roadmap', tabName: 'Tab 1' })).toEqual({});
  });

  it('caps the name as every name is capped', () => {
    const named = namesToGive({
      title: 'word '.repeat(30),
      documentName: 'Untitled canvas',
      tabName: 'Tab 1',
    });
    expect([...named.document!.to].length).toBeLessThanOrEqual(60);
  });
});

describe('namesToRestore', () => {
  const named = {
    document: { from: 'Untitled canvas', to: 'Login Flow' },
    tab: { from: 'Tab 1', to: 'Login Flow' },
  };

  it('puts back each name that still reads as given', () => {
    expect(namesToRestore(named, { documentName: 'Login Flow', tabName: 'Login Flow' })).toEqual({
      document: { from: 'Login Flow', to: 'Untitled canvas' },
      tab: { from: 'Login Flow', to: 'Tab 1' },
    });
  });

  it('leaves a name someone changed since, and a tab that is gone', () => {
    expect(namesToRestore(named, { documentName: 'Mine', tabName: null })).toEqual({});
    expect(namesToRestore({}, { documentName: 'Login Flow', tabName: 'Login Flow' })).toEqual({});
  });
});

describe('namedLines', () => {
  it('says each name given, in the Changes box', () => {
    expect(
      namedLines({
        document: { from: 'Untitled canvas', to: 'Login Flow' },
        tab: { from: 'Tab 1', to: 'Login Flow' },
      }),
    ).toEqual([
      { text: 'Named the canvas “Login Flow”', ok: true },
      { text: 'Named the tab “Login Flow”', ok: true },
    ]);
    expect(namedLines({})).toEqual([]);
  });
});
