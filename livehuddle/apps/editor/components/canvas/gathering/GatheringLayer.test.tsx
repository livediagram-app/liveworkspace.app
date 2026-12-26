// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createShape,
  setRoomClockOffset,
  type Element,
  type ElementDelta,
} from '@livehuddle/document';

// docs/specs/009-elements/gathering-pieces.md: a crowd sets the Balloons off once, a burst seen arriving shows the
// banner, the garden counts this screen's minutes ten at a time, the lyrics show on the nearest Screen while the mic
// is held, and walking off the mic ends your song. A Viewer sends nothing.

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const moments = vi.hoisted(() => ({ played: [] as string[] }));
vi.mock('@/lib/piece-moments', async (real) => ({
  ...(await real<object>()),
  playMoment: (id: string) => moments.played.push(id),
}));

import { setTimerPieceControls } from '@/lib/timer-piece-controls';
import { micHolder } from '@/lib/gathering/mic-holders';
import { GatheringLayer } from './GatheringLayer';

let sent: { id: string; delta: ElementDelta }[] = [];
const take = (takePart: boolean) =>
  setTimerPieceControls({ takePart, send: (id, delta) => sent.push({ id, delta }) });
const at = (
  kind: Parameters<typeof createShape>[0],
  x: number,
  y: number,
  extra = {},
): Element => ({ ...createShape(kind, x, y), id: kind, ...extra });
const balloons = at('balloons', 0, 0);
const foot = { x: 28, y: 99 };
const walker = (dx: number, seatedOn: string | null = null) => ({
  avatar: { x: foot.x + dx, y: foot.y, seatedOn },
});

function layer(props: Partial<Parameters<typeof GatheringLayer>[0]> = {}) {
  return (
    <GatheringLayer
      active
      elements={[balloons]}
      selfX={null}
      selfY={null}
      selfOn={null}
      peers={[]}
      takePart
      {...props}
    />
  );
}

beforeEach(() => {
  sent = [];
  moments.played = [];
  take(true);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  setRoomClockOffset(0);
  setTimerPieceControls(null);
});

describe('the gathering layer', () => {
  it('sends one burst when three gather, and none from a Viewer', () => {
    const { rerender } = render(layer({ peers: [walker(0), walker(10)] }));
    expect(sent).toHaveLength(0);
    rerender(layer({ peers: [walker(0), walker(10)], selfX: foot.x, selfY: foot.y }));
    expect(sent.map((s) => s.delta)).toMatchObject([
      { kind: 'piece-play', act: { do: 'celebrate' } },
    ]);
    rerender(layer({ peers: [walker(0), walker(10), walker(20)], selfX: foot.x, selfY: foot.y }));
    expect(sent).toHaveLength(1);
    cleanup();
    sent = [];
    take(false);
    render(layer({ peers: [walker(0), walker(10), walker(20)], takePart: false }));
    expect(sent).toHaveLength(0);
  });

  it('shows the banner and plays the confetti for a burst seen arriving, never for one already there', () => {
    const burst = (seq: number) =>
      at('balloons', 0, 0, {
        piecePlay: { piece: 'balloons', seq, at: 1, message: 'Happy Birthday Sam!', ids: [] },
      });
    const { rerender } = render(layer({ elements: [burst(3)] }));
    expect(screen.queryByText('Happy Birthday Sam!')).toBeNull();
    rerender(layer({ elements: [burst(4)] }));
    expect(screen.getByText('Happy Birthday Sam!')).toBeTruthy();
    expect(moments.played).toEqual(['balloons']);
  });

  // docs/specs/009-elements/gathering-pieces.md "Whose clock".
  it("shows a song's line by the room's clock, whatever this device's says", () => {
    vi.useFakeTimers();
    const song = { title: 'Mine', lines: ['one', 'two', 'three'] };
    const startedAt = Date.now() - 4000;
    const mic = at('karaoke-mic', 100, 100, {
      piecePlay: { piece: 'karaoke', song, startedAt, by: 'them' },
    });
    const card = () => document.querySelector('[data-lyrics-card]');
    // This device two minutes fast, then two minutes slow: the second line both times, once the room has spoken.
    for (const wrong of [120_000, -120_000]) {
      vi.setSystemTime(startedAt + 4000 + wrong);
      render(layer({ elements: [mic], peers: [walker(0, 'karaoke-mic')] }));
      act(() => setRoomClockOffset(-wrong));
      expect(card()?.textContent).toContain('two');
      cleanup();
      setRoomClockOffset(0);
    }
    // A start no clock could have yet is a song long over.
    vi.setSystemTime(startedAt - 60_000);
    render(layer({ elements: [mic], peers: [walker(0, 'karaoke-mic')] }));
    expect(card()).toBeNull();
  });

  it('sets the balloons off by the room time, and past a burst stamped far ahead', () => {
    setRoomClockOffset(-3_600_000);
    const peers = [walker(0), walker(10), walker(20)];
    const far = at('balloons', 0, 0, {
      piecePlay: { piece: 'balloons', seq: 1, at: Date.now() + 86_400_000, ids: ['a'] },
    });
    render(layer({ elements: [far], peers }));
    const sentAt = (sent[0]!.delta as { act: { at: number } }).act.at;
    expect(Math.abs(sentAt - (Date.now() - 3_600_000))).toBeLessThan(5000);
  });

  it('plays the drops for a watering after one stamped far ahead', () => {
    const bed = (lastWater: number) =>
      at('garden-bed', 0, 0, {
        piecePlay: { piece: 'garden', minutes: 60, lastVisit: lastWater, lastWater, ids: [] },
      });
    const now = Date.now();
    const { rerender } = render(layer({ elements: [bed(now + 86_400_000)] }));
    rerender(layer({ elements: [bed(now)] }));
    expect(moments.played).toEqual(['garden-bed']);
    // An undo back to an earlier watering plays nothing.
    rerender(layer({ elements: [bed(now - 60_000)] }));
    expect(moments.played).toEqual(['garden-bed']);
  });

  it('counts the garden ten minutes at a time while the tab is visible', () => {
    vi.useFakeTimers();
    const garden = at('garden-bed', 400, 400);
    render(layer({ elements: [garden] }));
    act(() => {
      vi.advanceTimersByTime(9 * 60_000);
    });
    expect(sent).toHaveLength(0);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(sent.map((s) => s.delta)).toMatchObject([
      { kind: 'piece-play', act: { do: 'garden-visit', minutes: 10 } },
    ]);
  });

  it('shows the lyrics on the nearest Screen while the mic is held, and ends your song as you walk off', () => {
    const song = { title: 'Row Row Row Your Boat', lines: ['Row, row, row your boat'] };
    const mic = at('karaoke-mic', 100, 100, {
      piecePlay: { piece: 'karaoke', song, startedAt: Date.now(), by: 'me' },
    });
    const screenEl = at('screen', 300, 60);
    const { rerender, container } = render(layer({ elements: [mic, screenEl] }));
    // Nobody at the mic: nothing shows.
    expect(container.ownerDocument.querySelector('[data-lyrics-card]')).toBeNull();
    rerender(layer({ elements: [mic, screenEl], selfOn: 'karaoke-mic' }));
    expect(micHolder('karaoke-mic')).toBe('self');
    expect(screen.getByText('Row, row, row your boat')).toBeTruthy();
    rerender(layer({ elements: [mic, screenEl], selfOn: null }));
    expect(sent.map((s) => s.delta)).toEqual([{ kind: 'piece-play', act: { do: 'karaoke-stop' } }]);
  });
});
