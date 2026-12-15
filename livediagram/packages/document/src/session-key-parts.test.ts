// A key drawn from plain parts takes no dot (session.ts keyLegendIds; docs/specs/012-collaboration/session-tools.md
// "Votable targets"; Work Tracker 1843): the Flowchart template's Key card and its sample shapes, never the steps.
import { describe, expect, it } from 'vitest';
import { createText } from './factories';
import { createShape } from './shape-factory';
import { isVotableInVote, keyLegendIds } from './session';
import type { Element } from './index';

const at = <T extends Element>(el: T, x: number, y: number, width: number, height: number): T => ({
  ...el,
  x,
  y,
  width,
  height,
});

function board() {
  const step = { ...at(createShape('square', 0, 0), 0, 0, 160, 60), label: 'Charge card' };
  const blank = at(createShape('square', 0, 200), 0, 200, 120, 60);
  const card = { ...at(createShape('square', 400, 0), 400, 0, 250, 300), label: '' };
  const title = { ...at(createText(420, 20), 420, 20, 210, 28), label: 'Key' };
  const sample = { ...at(createShape('diamond', 420, 70), 420, 70, 56, 34), label: '' };
  const caption = { ...at(createText(490, 74), 490, 74, 140, 28), label: 'Decision (yes / no)' };
  return {
    step,
    blank,
    card,
    title,
    sample,
    caption,
    all: [step, blank, card, title, sample, caption],
  };
}

describe('keyLegendIds', () => {
  it('finds the card round a "Key" title and the textless samples inside it', () => {
    const b = board();
    expect([...keyLegendIds(b.all)].sort()).toEqual([b.card.id, b.sample.id].sort());
  });

  it('reads "Legend" too, and finds nothing with no title', () => {
    const b = board();
    expect(
      keyLegendIds([...b.all.filter((e) => e !== b.title), { ...b.title, label: 'legend' }]).size,
    ).toBe(2);
    expect(keyLegendIds(b.all.filter((e) => e !== b.title)).size).toBe(0);
  });

  it('leaves a labelled sample and anything outside the card votable', () => {
    const b = board();
    const named = { ...b.sample, label: 'Pick me' };
    const ids = keyLegendIds([b.step, b.blank, b.card, b.title, named]);
    expect(ids.has(named.id)).toBe(false);
    expect(ids.has(b.blank.id)).toBe(false);
  });

  it('keeps a vote off the key parts, and on the steps', () => {
    const b = board();
    const parts = keyLegendIds(b.all);
    expect(isVotableInVote(b.sample, null, undefined, parts)).toBe(false);
    expect(isVotableInVote(b.card, null, undefined, parts)).toBe(false);
    expect(isVotableInVote(b.step, null, undefined, parts)).toBe(true);
    expect(isVotableInVote(b.sample, null, undefined)).toBe(true);
  });
});
