// @vitest-environment jsdom
// Add from Photo's steps with a mocked read (docs/specs/026-plan/card-from-photo.md "The flow", "When no AI is
// available", "No AI"): capture, reading, review and the run; Fill In Myself; each failure landing in the review with
// the photo kept and its callout; No AI never asking; offline; and the telemetry each step counts.
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CARD_PHOTO_WORDS, type ItemTypeDef } from '@liveplanner/items';
import type { CardPhotoResponse } from '@liveplanner/api-schema';
import { fakeCodec } from '@liveworkspace/workbench/lib/import-images/test-fakes';
import { DraftRefusal } from '@/components/describe/draft-client';
import { PHOTO_NOT_IMAGE } from './card-photo-copies';
import {
  PHOTO_NOT_SENT,
  PHOTO_OFFLINE,
  PHOTO_OFFLINE_ADD,
  useCardPhotoRun,
  type PhotoRunDeps,
} from './useCardPhotoRun';
import { photoHome } from './card-photo-review';

const events: string[] = [];
vi.mock('@/lib/telemetry', () => ({
  track: (category: string, action: string, type: string) =>
    void events.push(`${category}·${action}·${type}`),
}));

const TASK: ItemTypeDef = {
  id: 'task',
  label: 'Task',
  newTitle: 'New task',
  glyph: 'item',
  color: '#2563eb',
  fields: ['title', 'description', 'attachments', 'f-tag'],
  custom: [{ id: 'f-tag', label: 'Asset Tag', kind: 'text' }],
};
const BUG: ItemTypeDef = { ...TASK, id: 'bug', label: 'Bug', fields: ['title'], custom: [] };
const READ: CardPhotoResponse = {
  card: {
    title: 'Office chair',
    description: 'Black mesh.',
    labels: [],
    fields: { 'f-tag': 'LW-1' },
  },
  dropped: 0,
  provider: 'built-in',
};

let send: ReturnType<typeof vi.fn<PhotoRunDeps['send']>>;
let online: boolean;
let added: { type: string; fields: unknown; after: string | null }[];
const photo = () => new File([new Uint8Array(100)], 'chair.jpg', { type: 'image/jpeg' });

const depsOf = (over: Partial<PhotoRunDeps> = {}): PhotoRunDeps => ({
  types: [TASK, BUG],
  firstTypeId: 'task',
  columnName: 'To Do',
  aiOn: true,
  codec: async () => fakeCodec().codec,
  toDataUrl: async () => 'data:image/jpeg;base64,QUJD',
  send,
  request: { projectId: 'p1' },
  takeCredits: () => false,
  settleCredits: () => {},
  homeOf: (type) => photoHome(type, true),
  add: {
    types: [TASK, BUG],
    upload: async () => ({ id: 'img_1', size: 100, type: 'image/webp' }),
    turnOnAttachments: () => true,
    add: (c, how) => {
      added.push({ type: c.type, fields: c.fields, after: how.after });
      return `card_${added.length}`;
    },
  },
  online: () => online,
  announce: () => {},
  ...over,
});

beforeEach(() => {
  events.length = 0;
  online = true;
  added = [];
  send = vi.fn<PhotoRunDeps['send']>(async () => READ);
  URL.createObjectURL = vi.fn(() => 'blob:photo');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

const start = (over: Partial<PhotoRunDeps> = {}) => renderHook(() => useCardPhotoRun(depsOf(over)));

// A promise answered by hand.
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((yes) => {
    resolve = yes;
  });
  return { promise, resolve };
}

describe('a run', () => {
  it('reads a photo into the review, adds the card with the photo, and starts the next', async () => {
    const { result } = start();
    expect(result.current.step).toBe('capture');
    await act(() => result.current.choose(photo()));
    expect(result.current.step).toBe('review');
    expect(send).toHaveBeenCalledWith(
      { projectId: 'p1', typeId: 'task', column: 'To Do', image: 'data:image/jpeg;base64,QUJD' },
      expect.any(AbortSignal),
    );
    expect(result.current.review?.rows.find((r) => r.key === 'f-tag')?.value).toBe('LW-1');
    await act(async () => void (await result.current.add(false)));
    expect(added[0]).toMatchObject({
      type: 'task',
      after: null,
      fields: {
        title: 'Office chair',
        description: 'Black mesh.',
        'f-tag': 'LW-1',
        attachments: [expect.objectContaining({ id: 'img_1', cover: true })],
      },
    });
    expect(result.current.step).toBe('next');
    expect(result.current.added).toBe('Added “Office chair” to To Do.');
    expect(result.current.run).toEqual([
      { id: 'card_1', title: 'Office chair', thumb: 'blob:photo' },
    ]);
    // The next photo lands after the last.
    await act(() => result.current.choose(photo()));
    await act(async () => void (await result.current.add(false)));
    expect(added[1]?.after).toBe('card_1');
    expect(events).toEqual([
      'Plan·Opened·CardFromPhoto',
      'Plan·Used·CardFromPhoto',
      'Plan·Created·CardFromPhoto',
      'Plan·Used·CardFromPhoto',
      'Plan·Created·CardFromPhoto',
    ]);
  });

  // card-from-photo.md "The flow": the read is dropped when the photo changes or the dialog closes, one not sent yet too.
  it.each([
    ['the dialog closes', (r: ReturnType<typeof start>) => r.result.current.close()],
    ['the dialog goes away', (r: ReturnType<typeof start>) => r.unmount()],
    ['Change Photo is pressed', (r: ReturnType<typeof start>) => r.result.current.changePhoto()],
  ])('sends nothing when %s while the photo is made ready', async (_when, leave) => {
    const codec = deferred<ReturnType<typeof fakeCodec>['codec']>();
    const hook = start({ codec: () => codec.promise });
    let chosen: Promise<void> = Promise.resolve();
    act(() => void (chosen = hook.result.current.choose(photo())));
    act(() => leave(hook));
    codec.resolve(fakeCodec().codec);
    await act(() => chosen);
    expect(send).not.toHaveBeenCalled();
  });

  it('keeps the later of two photos chosen quickly, and says when a photo can’t be opened offline', async () => {
    const slow = deferred<ReturnType<typeof fakeCodec>['codec']>();
    const codec = vi
      .fn<PhotoRunDeps['codec']>()
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce(fakeCodec().codec)
      .mockRejectedValueOnce(new Error('chunk'));
    const { result } = start({ codec });
    let first: Promise<void> = Promise.resolve();
    act(() => void (first = result.current.choose(photo())));
    await act(() => result.current.choose(photo()));
    slow.resolve(fakeCodec().codec);
    await act(() => first);
    expect(send).toHaveBeenCalledTimes(1);
    act(() => result.current.changePhoto());
    await act(() => result.current.choose(photo()));
    expect(result.current.preparing).toBe(false);
    expect(result.current.bandSaid).toBe(PHOTO_NOT_SENT);
  });

  it('counts an unticked suggestion once, and a read closed with no card', async () => {
    const { result } = start();
    await act(() => result.current.choose(photo()));
    act(() => result.current.toggle('description'));
    await act(async () => void (await result.current.add(false)));
    expect(events).toContain('Plan·Cleared·CardFromPhotoSuggestion');
    await act(() => result.current.choose(photo()));
    act(() => result.current.close());
    expect(events.at(-1)).toBe('Plan·Closed·CardFromPhoto');
  });

  it('carries a type picked during the run to the next photo', async () => {
    const { result } = start();
    await act(() => result.current.choose(photo()));
    act(() => result.current.pickType('bug'));
    expect(result.current.review?.rows.map((r) => r.key)).toEqual(['title']);
    await act(async () => void (await result.current.add(false)));
    await act(() => result.current.choose(photo()));
    expect(send.mock.calls[1]![0].typeId).toBe('bug');
  });

  it('adds the card once when two presses land in one event (Enter in the title and Ctrl Enter)', async () => {
    const { result } = start();
    await act(() => result.current.choose(photo()));
    await act(async () => {
      await Promise.all([result.current.add(false), result.current.add(false)]);
    });
    expect(added).toHaveLength(1);
    expect(result.current.run).toHaveLength(1);
  });

  it('adds nothing without a title', async () => {
    const { result } = start();
    await act(() => result.current.choose(photo()));
    act(() => result.current.change('title', ''));
    expect(await result.current.add(false)).toBeNull();
    expect(added).toEqual([]);
  });

  it('says a file that isn’t an image, sending nothing', async () => {
    const { result } = start();
    await act(() =>
      result.current.choose(new File(['hello'], 'notes.txt', { type: 'text/plain' })),
    );
    expect(result.current.step).toBe('capture');
    expect(result.current.bandSaid).toBe(PHOTO_NOT_IMAGE);
    expect(send).not.toHaveBeenCalled();
  });

  it('says a photo the browser can’t open, keeping the capture step', async () => {
    const { result } = start({ codec: async () => fakeCodec({ size: null }).codec });
    await act(() => result.current.choose(photo(), true));
    expect(result.current.step).toBe('capture');
    expect(result.current.bandSaid).toContain('isn’t a photo');
    expect(send).not.toHaveBeenCalled();
  });
});

describe('without suggestions', () => {
  it('No AI: the review opens empty at once, nothing sent', async () => {
    const { result } = start({ aiOn: false });
    await act(() => result.current.choose(photo()));
    expect(result.current.step).toBe('review');
    expect(result.current.review?.rows.every((r) => r.value === undefined)).toBe(true);
    expect(result.current.callout).toBeNull();
    expect(send).not.toHaveBeenCalled();
    expect(events).not.toContain('Plan·Used·CardFromPhoto');
  });

  it('Fill In Myself stops waiting: the review opens empty, the photo kept', async () => {
    send.mockImplementation(() => new Promise(() => {}));
    const { result } = start();
    act(() => void result.current.choose(photo()));
    await waitFor(() => expect(result.current.step).toBe('reading'));
    act(() => result.current.fillIn());
    expect(result.current.step).toBe('review');
    expect(result.current.preview).toBe('blob:photo');
    expect(result.current.review?.rows.every((r) => r.value === undefined)).toBe(true);
  });

  it('an unreadable photo says why', async () => {
    send.mockResolvedValue({ unreadable: 'dark', provider: 'built-in' });
    const { result } = start();
    await act(() => result.current.choose(photo()));
    expect(result.current.callout).toEqual({
      kind: 'unreadable',
      reason: 'dark',
      text: CARD_PHOTO_WORDS.unreadable.dark,
    });
  });

  it.each([
    [
      new DraftRefusal(429, 'ask_built_in_limit', 'Ask’s day words'),
      { kind: 'limit', text: 'Ask’s day words' },
    ],
    [
      new DraftRefusal(503, 'card_photo_unavailable', CARD_PHOTO_WORDS.notSetUp),
      { kind: 'unavailable' },
    ],
    [
      new DraftRefusal(503, 'card_photo_unavailable', CARD_PHOTO_WORDS.failed),
      { kind: 'failed', text: CARD_PHOTO_WORDS.failed },
    ],
    [new DraftRefusal(422, 'ai_key_failed', 'Key words'), { kind: 'key', text: 'Key words' }],
    [new TypeError('Failed to fetch'), { kind: 'failed', text: PHOTO_NOT_SENT }],
  ])('a failed read lands in the review with its callout (%s)', async (error, callout) => {
    send.mockRejectedValue(error);
    const { result } = start();
    await act(() => result.current.choose(photo()));
    expect(result.current.step).toBe('review');
    expect(result.current.callout).toMatchObject(callout);
  });

  it('the credits used: the notice, when the credits refused it', async () => {
    send.mockRejectedValue(new DraftRefusal(429, 'ai_credits_used', 'Used'));
    const { result } = start({ takeCredits: () => true });
    await act(() => result.current.choose(photo()));
    expect(result.current.callout).toEqual({ kind: 'credits' });
  });

  it('offline: says so with Retry, which reads again once back; Add Card waits for a connection', async () => {
    online = false;
    const { result } = start();
    await act(() => result.current.choose(photo()));
    expect(result.current.callout).toEqual({ kind: 'offline', text: PHOTO_OFFLINE });
    expect(send).not.toHaveBeenCalled();
    act(() => result.current.change('title', 'Chair'));
    expect(await act(() => result.current.add(false))).toBeNull();
    expect(result.current.addSaid).toBe(PHOTO_OFFLINE_ADD);
    online = true;
    await act(async () => result.current.retry());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  });

  it('a refused upload is said, and the review kept', async () => {
    const deps = depsOf();
    deps.add.upload = async () => {
      throw new Error('Over the limit.');
    };
    const { result } = renderHook(() => useCardPhotoRun(deps));
    await act(() => result.current.choose(photo()));
    await act(async () => void (await result.current.add(false)));
    expect(result.current.addSaid).toBe('Over the limit.');
    expect(result.current.step).toBe('review');
    // Keep Photo off: added without it.
    act(() => result.current.setKeep(false));
    await act(async () => void (await result.current.add(false)));
    expect(added).toHaveLength(1);
  });
});
