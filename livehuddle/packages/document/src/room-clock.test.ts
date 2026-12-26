// docs/specs/009-elements/gathering-pieces.md "Whose clock", "Counted once, by the room's order".
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape } from './shape-factory';
import { mergeLedgerIntoTab, recordInLedger, type ElementLedger } from './collab-ledger';
import {
  applyPlayAct,
  boundPlayOp,
  BURST_GAP_MS,
  idlePlay,
  type PiecePlay,
  type PlayAct,
} from './piece-play';
import { mayStartNewBoard, type BoardGame } from './board-game';
import { gardenWilted, WATER_GAP_MS } from './team-garden';
import {
  noteRoomTime,
  onRoomClockChange,
  ROOM_CLOCK_SLACK_MS,
  roomClockOffset,
  roomNow,
  setRoomClockOffset,
} from './room-clock';
import type { ShapeElement, Tab } from './index';

const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

afterEach(() => {
  vi.useRealTimers();
  setRoomClockOffset(0);
});

describe("the room's clock", () => {
  it('follows the time the room says, and ignores anything else', () => {
    vi.useFakeTimers({ now: NOW });
    const heard = vi.fn();
    const stop = onRoomClockChange(heard);
    noteRoomTime(NOW - 90_000);
    expect(roomClockOffset()).toBe(-90_000);
    expect(roomNow()).toBe(NOW - 90_000);
    noteRoomTime(NOW - 90_000);
    for (const bad of [undefined, null, 'x', NaN, Infinity, 0, -1]) noteRoomTime(bad);
    expect(roomNow()).toBe(NOW - 90_000);
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
    noteRoomTime(NOW);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('brings an act stamped far ahead back to the time given, and leaves the rest as it came', () => {
    const op = (act: unknown) => ({
      kind: 'el-delta',
      elementId: 'e',
      delta: { kind: 'piece-play', act },
    });
    expect(boundPlayOp(op({ do: 'celebrate', id: 'a', at: NOW + DAY }), NOW)).toEqual(
      op({ do: 'celebrate', id: 'a', at: NOW }),
    );
    const song = { title: 'T', lines: ['a'] };
    const sing = (startedAt: number) => op({ do: 'karaoke-sing', song, startedAt, by: 'k' });
    expect(boundPlayOp(sing(NOW + DAY), NOW)).toEqual(sing(NOW));
    for (const same of [
      sing(NOW),
      op({ do: 'celebrate', id: 'a', at: NOW + ROOM_CLOCK_SLACK_MS }),
      op({ do: 'karaoke-stop' }),
      op({ do: 'nonsense', at: NOW + DAY }),
      { kind: 'el-delta', delta: null },
      { kind: 'el', at: NOW + DAY },
      null,
    ])
      expect(boundPlayOp(same, NOW)).toBe(same);
  });
});

describe('a stored time far ahead', () => {
  it('is read as past, so the balloons, the garden and the table are not locked', () => {
    const balloons: PiecePlay = { piece: 'balloons', seq: 1, at: NOW + DAY, ids: ['a'] };
    expect(applyPlayAct(balloons, { do: 'celebrate', id: 'b', at: NOW }, NOW)).toMatchObject({
      seq: 2,
      at: NOW,
    });
    const garden: PiecePlay = {
      piece: 'garden',
      minutes: 30,
      lastVisit: NOW + DAY,
      lastWater: NOW + DAY,
      ids: ['a'],
    };
    expect(applyPlayAct(garden, { do: 'garden-water', id: 'b', at: NOW }, NOW)).toMatchObject({
      minutes: 60,
      lastVisit: NOW,
      lastWater: NOW,
    });
    expect(gardenWilted(NOW + DAY, NOW)).toBe(true);
    expect(gardenWilted(NOW, NOW)).toBe(false);
    const game: BoardGame = {
      rules: 'chess',
      id: 'g',
      moves: ['e2e4'],
      white: { by: 'a', name: 'A' },
      at: NOW + DAY,
    };
    expect(mayStartNewBoard(game, 'z', NOW)).toBe(true);
    expect(mayStartNewBoard({ ...game, at: NOW }, 'z', NOW)).toBe(false);
    expect(
      applyPlayAct(
        { piece: 'board', game },
        { do: 'board-new', game: 'h', rules: 'chess', by: 'z', at: NOW },
        NOW,
      ),
    ).toMatchObject({ game: { id: 'h', at: NOW } });
  });

  it('never enters a piece from an act', () => {
    expect(
      applyPlayAct(idlePlay('balloons'), { do: 'celebrate', id: 'a', at: NOW + DAY }, NOW),
    ).toMatchObject({ at: NOW });
  });
});

describe('a replay counts each act once', () => {
  const tab = (shape: 'balloons' | 'garden-bed', piecePlay?: PiecePlay) =>
    ({
      id: 't',
      elements: [{ ...createShape(shape, 0, 0), id: 'e', ...(piecePlay ? { piecePlay } : {}) }],
    }) as unknown as Tab;
  const playOf = (t: Tab) => (t.elements[0] as ShapeElement).piecePlay;
  const ledgerOf = (acts: PlayAct[]) => {
    let entry: ElementLedger | undefined;
    acts.forEach((act, i) => {
      const op = {
        kind: 'el-delta',
        tabId: 't',
        elementId: 'e',
        delta: { kind: 'piece-play', act },
      };
      entry = recordInLedger(entry, op as never, i + 1)!;
    });
    return { elements: { e: entry! } };
  };

  it('of a garden that has dropped the oldest ids', () => {
    const acts: PlayAct[] = Array.from({ length: 20 }, (_, i) => ({
      do: 'garden-visit',
      id: `v${i}`,
      minutes: 10,
      at: NOW + i,
    }));
    const once = mergeLedgerIntoTab(tab('garden-bed'), ledgerOf(acts), 0);
    expect(playOf(once)).toMatchObject({ minutes: 200 });
    expect(playOf(mergeLedgerIntoTab(once, ledgerOf(acts), 0))).toMatchObject({ minutes: 200 });
    // One the save had not seen still counts.
    const more = ledgerOf([...acts, { do: 'garden-visit', id: 'new', minutes: 10, at: NOW }]);
    expect(playOf(mergeLedgerIntoTab(once, more, 0))).toMatchObject({ minutes: 210 });
  });

  it('of balloons and a garden whose stored time is far ahead', () => {
    const bursts: PlayAct[] = Array.from({ length: 12 }, (_, i) => ({
      do: 'celebrate',
      id: `b${i}`,
      at: 1000 + i * BURST_GAP_MS,
    }));
    const once = mergeLedgerIntoTab(tab('balloons'), ledgerOf(bursts), 0);
    const ahead = { ...playOf(once), at: Date.now() + DAY } as PiecePlay;
    expect(ahead).toMatchObject({ seq: 12 });
    expect(playOf(mergeLedgerIntoTab(tab('balloons', ahead), ledgerOf(bursts), 0))).toEqual(ahead);

    // The second watering came too soon after the first, so it never counted; nor does it on a replay.
    const waters: PlayAct[] = [
      { do: 'garden-water', id: 'w0', at: 1000 },
      { do: 'garden-water', id: 'w1', at: 2000 },
      { do: 'garden-water', id: 'w2', at: 1000 + WATER_GAP_MS },
    ];
    const watered = mergeLedgerIntoTab(tab('garden-bed'), ledgerOf(waters), 0);
    expect(playOf(watered)).toMatchObject({ minutes: 60 });
    const wrong = { ...playOf(watered), lastWater: Date.now() + DAY } as PiecePlay;
    expect(playOf(mergeLedgerIntoTab(tab('garden-bed', wrong), ledgerOf(waters), 0))).toEqual(
      wrong,
    );
  });
});
