// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isMoving,
  movedTo,
  noteMoved,
  onLeftServer,
  tellLeftServer,
  tellStore,
  whileItStays,
} from './item-moves';
import { MOVING, forgetOldMoves, whileItMoves } from './while-it-moves';
import { tellOfLeaving } from './leaving';

// Each product's docs/specs/006-*/offline-mode.md "Edits made while it moves".

const check = vi.fn(async (_id: string) => {});
const quiet = { quiet: () => true, refuse: () => new Error('still saving') };
const turn = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(() => tellStore({ name: 'app-offline', check }));
afterEach(() => {
  tellStore(null);
  tellOfLeaving(() => false);
  localStorage.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('a save while its item moves', () => {
  it('waits for the move, then asks where the item is before it goes', async () => {
    const order: string[] = [];
    check.mockImplementation(async () => void order.push('asked'));
    let land!: () => void;
    const move = whileItMoves('a', quiet, async () => {
      order.push('moving');
      await new Promise<void>((resolve) => (land = resolve));
      order.push('moved');
    });
    await turn();
    const saves = [1, 2].map((n) => whileItStays('a', async () => order.push(`save ${n}`)));
    const elsewhere = whileItStays('b', async () => order.push('another item'));
    await elsewhere;
    expect(order).toEqual(['moving', 'asked', 'another item']);
    land();
    await Promise.all([move, ...saves]);
    expect(order.slice(3)).toEqual(['moved', 'asked', 'asked', 'save 1', 'save 2']);
  });

  it('goes at once from a page that is closing', async () => {
    tellOfLeaving(
      () => true,
      () => true,
    );
    let land!: () => void;
    const move = whileItMoves('a', quiet, () => new Promise<void>((resolve) => (land = resolve)));
    await turn();
    expect(await whileItStays('a', async () => 'saved')).toBe('saved');
    expect(check).not.toHaveBeenCalled();
    land();
    await move;
  });

  it('works with no store told yet', async () => {
    tellStore(null);
    expect(await whileItStays('a', async () => 'saved')).toBe('saved');
  });
});

describe('a move', () => {
  it('starts once the saves on their way have landed', async () => {
    const order: string[] = [];
    let land!: () => void;
    const save = whileItStays('a', async () => {
      await new Promise<void>((resolve) => (land = resolve));
      order.push('saved');
    });
    await turn();
    const move = whileItMoves('a', quiet, async () => void order.push('moved'));
    await turn();
    expect(order).toEqual([]);
    land();
    await Promise.all([save, move]);
    expect(order).toEqual(['saved', 'moved']);
  });

  it('lets saves through until nothing is left unsaved', async () => {
    let unsaved = true;
    const move = whileItMoves('a', { ...quiet, quiet: () => !unsaved }, async () => 'moved');
    await turn(20);
    await whileItStays('a', async () => void (unsaved = false));
    expect(await move).toBe('moved');
  });

  it('is refused when a save never lands, or what is unsaved never saves', async () => {
    vi.useFakeTimers();
    try {
      let land!: () => void;
      const save = whileItStays('a', () => new Promise<void>((resolve) => (land = resolve)));
      const stuck = expect(whileItMoves('a', quiet, async () => {})).rejects.toThrow(
        'still saving',
      );
      const typing = expect(
        whileItMoves('b', { ...quiet, quiet: () => false }, async () => {}),
      ).rejects.toThrow('still saving');
      await vi.advanceTimersByTimeAsync(11_000);
      await Promise.all([stuck, typing]);
      land();
      await save;
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves a second one undone, and lets its own failure through', async () => {
    let fail!: (err: Error) => void;
    const first = whileItMoves('a', quiet, () => new Promise((_r, reject) => (fail = reject)));
    await turn();
    const second = vi.fn(async () => {});
    expect(await whileItMoves('a', quiet, second)).toBe(MOVING);
    expect(second).not.toHaveBeenCalled();
    fail(new Error('offline'));
    await expect(first).rejects.toThrow('offline');
    expect(await whileItMoves('a', quiet, async () => 'moved')).toBe('moved');
  });
});

describe('where an item went', () => {
  it('is read back by every tab, the last move only', () => {
    expect(movedTo('a')).toBeNull();
    noteMoved('a', 'here');
    expect(movedTo('a')).toBe('here');
    noteMoved('a', 'server');
    expect(movedTo('a')).toBe('server');
    expect(movedTo('b')).toBeNull();
    localStorage.setItem('app-offline:moved:b', `elsewhere:${Date.now()}`);
    expect(movedTo('b')).toBeNull();
  });

  it('is nothing once it is a day old: a tab that crashed in a move is not still moving it', () => {
    const old = Date.now() - 25 * 60 * 60_000;
    localStorage.setItem('app-offline:moved:a', `moving:${old}`);
    noteMoved('b', 'here', old);
    expect([isMoving('a'), movedTo('b')]).toEqual([false, null]);
  });

  it('is being moved while a move runs, and where it was when one fails', async () => {
    let end!: (err?: Error) => void;
    const move = (id: string) =>
      whileItMoves(
        id,
        quiet,
        () => new Promise<void>((resolve, reject) => (end = (e) => (e ? reject(e) : resolve()))),
      );
    const failing = move('a');
    await turn();
    expect([isMoving('a'), movedTo('a')]).toEqual([true, null]);
    end(new Error('offline'));
    await expect(failing).rejects.toThrow('offline');
    expect([isMoving('a'), movedTo('a')]).toEqual([false, null]);
    const landing = move('a');
    await turn();
    noteMoved('a', 'here');
    end();
    await landing;
    expect([isMoving('a'), movedTo('a')]).toEqual([false, 'here']);
  });

  it('is forgotten after a day, and nothing else with it', () => {
    noteMoved('old', 'here', 1_000);
    noteMoved('new', 'here', 90_000_000);
    localStorage.setItem('app-offline:moved:odd', 'here');
    localStorage.setItem('another', 'setting');
    forgetOldMoves(90_000_001);
    expect(Object.keys(localStorage).sort()).toEqual(['another', 'app-offline:moved:new']);
  });

  it('goes with the next move of anything', async () => {
    noteMoved('old', 'here', 1_000);
    await whileItMoves('a', quiet, async () => {});
    expect(localStorage).toHaveLength(0);
  });

  it('is nothing with no store, or no storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    noteMoved('a', 'here');
    expect(movedTo('a')).toBeNull();
    vi.spyOn(Storage.prototype, 'key').mockImplementation(() => {
      throw new Error('blocked');
    });
    noteMoved('b', 'here');
    forgetOldMoves();
    tellStore(null);
    noteMoved('a', 'here');
    forgetOldMoves();
    expect(movedTo('a')).toBeNull();
  });

  it('tells who holds its old revisions that it left the server', () => {
    const heard = vi.fn();
    const stop = onLeftServer(heard);
    tellLeftServer();
    stop();
    tellLeftServer();
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
