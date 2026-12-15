// Add Card in Add from Photo (docs/specs/026-plan/card-from-photo.md "The photo on the card"): the photo uploaded only
// now and put where the type holds it (Attachments as the cover, the first Image field, Attachments turned on for an
// Editor), not kept for a Participant or with Keep Photo off, and a refused upload making nothing.
import { describe, expect, it, vi } from 'vitest';
import type { ItemTypeDef } from '@liveplanner/items';
import { addCardFromPhoto, type PhotoAddDeps } from './card-photo-add';
import { changeRow, reviewOf, type PhotoHome } from './card-photo-review';

const TASK: ItemTypeDef = {
  id: 'task',
  label: 'Task',
  newTitle: 'New task',
  glyph: 'item',
  color: '#2563eb',
  fields: ['title', 'description', 'g-pic'],
  custom: [{ id: 'g-pic', label: 'Picture', kind: 'image' }],
};
const card = new File([new Uint8Array(10)], 'Photo.webp', { type: 'image/webp' });
const review = changeRow(reviewOf(TASK, null), 'title', 'Broken chair');

const depsOf = (over: Partial<PhotoAddDeps> = {}) => {
  const deps: PhotoAddDeps = {
    types: [TASK],
    upload: vi.fn(async () => ({ id: 'img_1', size: 2048, type: 'image/webp' })),
    turnOnAttachments: vi.fn(() => true),
    add: vi.fn(() => 'card_1'),
    ...over,
  };
  return deps;
};
const HOW = { open: false, after: null };
const run = (home: PhotoHome, deps: PhotoAddDeps, keep = true) =>
  addCardFromPhoto(review, { home, keep, card }, HOW, deps);

describe('addCardFromPhoto', () => {
  it('puts the photo in Attachments as the cover', async () => {
    const deps = depsOf();
    expect(await run({ kind: 'attachments' }, deps)).toEqual({ ok: true, id: 'card_1' });
    expect(deps.add).toHaveBeenCalledWith(
      {
        type: 'task',
        fields: {
          title: 'Broken chair',
          attachments: [
            { id: 'img_1', name: 'Photo.webp', size: 2048, type: 'image/webp', cover: true },
          ],
        },
      },
      HOW,
    );
    expect(deps.turnOnAttachments).not.toHaveBeenCalled();
  });

  it('puts it in the first Image field', async () => {
    const deps = depsOf();
    await run({ kind: 'image', fieldId: 'g-pic' }, deps);
    expect(deps.add).toHaveBeenCalledWith(
      { type: 'task', fields: { title: 'Broken chair', 'g-pic': 'img_1' } },
      HOW,
    );
  });

  it('turns on Attachments for an Editor first, and says when the type can’t take them', async () => {
    const deps = depsOf();
    await run({ kind: 'turn-on' }, deps);
    expect(deps.turnOnAttachments).toHaveBeenCalledWith('task');
    const refused = depsOf({ turnOnAttachments: () => false });
    expect(await run({ kind: 'turn-on' }, refused)).toEqual({
      ok: false,
      said: 'Task cards can’t take Attachments.',
    });
    expect(refused.add).not.toHaveBeenCalled();
  });

  it('uploads nothing for a Participant’s type that can’t hold it, or with Keep Photo off', async () => {
    for (const [home, keep] of [
      [{ kind: 'none' }, true],
      [{ kind: 'attachments' }, false],
    ] as const) {
      const deps = depsOf();
      await run(home, deps, keep);
      expect(deps.upload).not.toHaveBeenCalled();
      expect(deps.add).toHaveBeenCalledWith(
        { type: 'task', fields: { title: 'Broken chair' } },
        HOW,
      );
    }
  });

  it('makes nothing when the upload is refused, saying it in the refusal’s words', async () => {
    const deps = depsOf({
      upload: async () => {
        throw new Error('That picture is over the 10 MB limit.');
      },
    });
    expect(await run({ kind: 'attachments' }, deps)).toEqual({
      ok: false,
      said: 'That picture is over the 10 MB limit.',
    });
    expect(deps.add).not.toHaveBeenCalled();
  });
});
