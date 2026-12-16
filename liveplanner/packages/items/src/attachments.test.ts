import { describe, expect, it } from 'vitest';
import {
  withAttachmentTurned,
  attachmentCover,
  attachmentName,
  attachmentSizeText,
  attachmentsValue,
  isPictureAttachmentType,
  itemAttachments,
  normaliseAttachments,
  withAttachmentsAdded,
  withCover,
  withoutAttachment,
  type ItemAttachment,
} from './attachments';
import { validateFields } from './fields';
import {
  ITEM_ATTACHMENTS_MAX,
  ITEM_ATTACHMENT_BYTES_LEGACY,
  ITEM_ATTACHMENT_BYTES_MAX,
  ITEM_ATTACHMENT_NAME_MAX,
} from './limits';
import { resolveFields } from './plan-names';
import { ITEM_TYPES } from './item-types';
import { tabsOf } from './type-catalogue';

// docs/specs/026-plan/items.md "Attachments".

const pic = (id: string, extra: Partial<ItemAttachment> = {}): ItemAttachment => ({
  id,
  name: `${id}.png`,
  size: 2048,
  type: 'image/png',
  ...extra,
});

describe('an Attachments value', () => {
  it('keeps up to the cap of pictures, each once, at most one the cover', () => {
    expect(normaliseAttachments([pic('a'), pic('b', { cover: true })])).toEqual([
      pic('a'),
      pic('b', { cover: true }),
    ]);
    const full = Array.from({ length: ITEM_ATTACHMENTS_MAX }, (_, i) => pic(`p${i}`));
    expect(normaliseAttachments(full)).toHaveLength(ITEM_ATTACHMENTS_MAX);
    expect(normaliseAttachments([...full, pic('one-more')])).toBeUndefined();
    expect(normaliseAttachments([pic('a'), pic('a')])).toBeUndefined();
    expect(
      normaliseAttachments([pic('a', { cover: true }), pic('b', { cover: true })]),
    ).toBeUndefined();
  });

  it('refuses anything that is not a picture entry', () => {
    const bad: unknown[] = [
      'a',
      null,
      { ...pic('a'), id: '' },
      { ...pic('a'), id: 'x'.repeat(201) },
      { ...pic('a'), name: 7 },
      { ...pic('a'), name: 'n'.repeat(ITEM_ATTACHMENT_NAME_MAX + 1) },
      { ...pic('a'), size: 0 },
      { ...pic('a'), size: 1.5 },
      { ...pic('a'), size: ITEM_ATTACHMENT_BYTES_MAX + 1 },
      { ...pic('a'), type: 'image/svg+xml' },
      { ...pic('a'), cover: false },
      { ...pic('a'), type: 'application/msword' },
      { ...pic('a'), type: 'application/pdf', cover: true },
    ];
    for (const entry of bad) expect(normaliseAttachments([entry])).toBeUndefined();
    expect(normaliseAttachments('not a list')).toBeUndefined();
  });

  it('names a blank file Image, and trims a name', () => {
    expect(normaliseAttachments([{ ...pic('a'), name: '   ' }])?.[0]?.name).toBe('Image');
    expect(attachmentName('  shot.png ')).toBe('shot.png');
    expect(Array.from(attachmentName('é'.repeat(300)))).toHaveLength(ITEM_ATTACHMENT_NAME_MAX);
  });

  it('is checked by every door through validateFields, an empty list refused', () => {
    expect(validateFields({ attachments: [pic('a')] }, 'patch')).toEqual({
      ok: true,
      fields: { attachments: [pic('a')] },
    });
    expect(validateFields({ attachments: [] }, 'patch')).toMatchObject({
      ok: false,
      error: 'field_value_invalid',
    });
    const over = Array.from({ length: ITEM_ATTACHMENTS_MAX + 1 }, (_, i) => pic(`p${i}`));
    expect(validateFields({ attachments: over }, 'patch')).toMatchObject({ ok: false });
  });

  it('is held to a tighter size bound where the caller keeps one (the api with Pro off)', () => {
    const bounds = { attachmentBytesMax: ITEM_ATTACHMENT_BYTES_LEGACY };
    const small = pic('a', { size: ITEM_ATTACHMENT_BYTES_LEGACY });
    const big = pic('b', { size: ITEM_ATTACHMENT_BYTES_LEGACY + 1 });
    // At the bound it passes; one byte over, on any attachment, the whole write is refused by its field.
    expect(validateFields({ attachments: [small] }, 'patch', bounds)).toEqual({
      ok: true,
      fields: { attachments: [small] },
    });
    expect(validateFields({ attachments: [small, big] }, 'patch', bounds)).toEqual({
      ok: false,
      error: 'field_value_invalid',
      field: 'attachments',
    });
    // The same picture without the bound is within the store's own.
    expect(validateFields({ attachments: [big] }, 'patch')).toMatchObject({ ok: true });
    // A write without attachments, or one already refused, is left as it was.
    expect(validateFields({ title: 'Plan' }, 'patch', bounds)).toMatchObject({ ok: true });
    expect(validateFields({ attachments: [] }, 'patch', bounds)).toMatchObject({ ok: false });
    expect(validateFields({ title: 'Plan' }, 'patch', {})).toMatchObject({ ok: true });
  });
});

describe('a card’s pictures', () => {
  const item = { fields: { attachments: [pic('a'), pic('b', { cover: true })] } };

  it('reads its list and its cover, none for a card without', () => {
    expect(itemAttachments(item).map((a) => a.id)).toEqual(['a', 'b']);
    expect(attachmentCover(item)?.id).toBe('b');
    expect(itemAttachments({ fields: {} })).toEqual([]);
    expect(attachmentCover({ fields: { attachments: 'junk' } })).toBeUndefined();
  });

  it('adds at the end, never twice, never a cover, up to the cap', () => {
    const { list, skipped } = withAttachmentsAdded(
      [pic('a')],
      [pic('a'), pic('b', { cover: true })],
    );
    expect(list).toEqual([pic('a'), pic('b')]);
    expect(skipped).toBe(0);
    const full = Array.from({ length: ITEM_ATTACHMENTS_MAX }, (_, i) => pic(`p${i}`));
    expect(withAttachmentsAdded(full, [pic('x'), pic('y')]).skipped).toBe(2);
  });

  it('sets, moves and clears the cover, and removes a picture', () => {
    const list = itemAttachments(item);
    expect(attachmentCover({ fields: { attachments: withCover(list, 'a') } })?.id).toBe('a');
    expect(withCover(list, null).some((a) => a.cover)).toBe(false);
    expect(withoutAttachment(list, 'b').map((a) => a.id)).toEqual(['a']);
    expect(attachmentsValue([])).toBeUndefined();
    expect(attachmentsValue(list)).toBe(list);
  });

  it('keeps a PDF an email brought, never as the cover', () => {
    const pdf = pic('q', { name: 'Quote.pdf', type: 'application/pdf' });
    expect(normaliseAttachments([pic('a'), pdf])).toEqual([pic('a'), pdf]);
    expect(withCover([pic('a', { cover: true }), pdf], 'q').some((a) => a.cover)).toBe(false);
    expect(isPictureAttachmentType('application/pdf')).toBe(false);
    expect(isPictureAttachmentType('image/gif')).toBe(true);
  });

  it('says a size as people read it', () => {
    expect(attachmentSizeText(200)).toBe('1 KB');
    expect(attachmentSizeText(820 * 1024)).toBe('820 KB');
    expect(attachmentSizeText(1.2 * 1024 * 1024)).toBe('1.2 MB');
    expect(attachmentSizeText(2 * 1024 * 1024)).toBe('2 MB');
    expect(attachmentSizeText(10 * 1024 * 1024)).toBe('10 MB');
  });
});

describe('Attachments on a type', () => {
  const task = ITEM_TYPES.find((t) => t.id === 'task')!;
  const withFiles = { ...task, fields: [...task.fields, 'attachments'] };

  it('sits in the default Overview tab, with the long-form fields', () => {
    expect(tabsOf(withFiles)[0]!.fields).toContain('attachments');
  });

  it('is never set by an agent, only cleared', () => {
    const named = resolveFields({ attachments: [pic('a')] }, withFiles, {
      statuses: [],
      items: [],
    });
    expect(named).toMatchObject({ ok: false, message: 'Attachments are added in the card panel.' });
  });
});

describe('withAttachmentTurned', () => {
  const a = {
    id: 'a',
    name: 'photo.webp',
    size: 10,
    type: 'image/webp' as const,
    cover: true as const,
  };
  const b = { id: 'b', name: 'b.png', size: 20, type: 'image/png' as const };

  it('swaps the entry in place, keeping its name and cover', () => {
    expect(withAttachmentTurned([b, a], 'a', { id: 'a2', size: 12.4, type: 'image/webp' })).toEqual(
      [b, { id: 'a2', name: 'photo.webp', size: 12, type: 'image/webp', cover: true }],
    );
  });

  it('follows a changed type in the name', () => {
    const turned = withAttachmentTurned([a], 'a', { id: 'p', size: 5, type: 'image/png' });
    expect(turned[0]!.name).toBe('photo.png');
    const jpeg = { id: 'j', name: 'shot.PNG', size: 5, type: 'image/png' as const };
    expect(
      withAttachmentTurned([jpeg], 'j', { id: 'k', size: 5, type: 'image/jpeg' })[0]!.name,
    ).toBe('shot.jpg');
    const kept = { id: 'j', name: 'shot.jpeg', size: 5, type: 'image/png' as const };
    expect(
      withAttachmentTurned([kept], 'j', { id: 'k', size: 5, type: 'image/jpeg' })[0]!.name,
    ).toBe('shot.jpeg');
    const bare = { id: 'n', name: 'scan', size: 5, type: 'image/webp' as const };
    expect(withAttachmentTurned([bare], 'n', { id: 'm', size: 0, type: 'image/png' })[0]).toEqual({
      id: 'm',
      name: 'scan',
      size: 1,
      type: 'image/png',
    });
  });

  it('drops a twin already holding the turned picture, keeping its cover', () => {
    const plain = { ...a, cover: undefined };
    delete plain.cover;
    const twin = { ...b, cover: true as const };
    expect(
      withAttachmentTurned([plain, twin], 'a', { id: 'b', size: 20, type: 'image/png' }),
    ).toEqual([{ id: 'b', name: 'photo.png', size: 20, type: 'image/png', cover: true }]);
  });

  it('keeps the entry when the turn lands on the same picture', () => {
    expect(withAttachmentTurned([b], 'b', { id: 'b', size: 20, type: 'image/png' })).toEqual([b]);
  });

  it('is the same list when the picture is not there', () => {
    expect(withAttachmentTurned([b], 'x', { id: 'y', size: 1, type: 'image/png' })).toEqual([b]);
  });
});
