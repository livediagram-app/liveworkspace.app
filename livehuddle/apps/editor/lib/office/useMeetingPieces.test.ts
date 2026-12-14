// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ToastActionSpec } from '@/hooks/ui/useToast';
import { miniKnock, resetMiniKnock } from '@/lib/mini-view/mini-view-knock';
import { receiveKnockOp } from './knock-inbox';
import { podDoorFront } from '@livehuddle/avatar/pod';
import { meetingLive } from './meeting-live';
import { useMeetingPieces, type MeetingPiecesDeps } from './useMeetingPieces';

// docs/specs/012-collaboration/knock.md "Being knocked".

const actions: ToastActionSpec[] = [];
const infos: { message: string; important?: boolean }[] = [];
const toast = {
  action: (spec: ToastActionSpec) => actions.push(spec),
  dismissAction: () => {},
  info: (message: string, options?: { important?: boolean }) =>
    infos.push({ message, important: options?.important }),
};
vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => toast }));
vi.mock('./knock-inbox', async (load) => ({
  ...(await load<typeof import('./knock-inbox')>()),
  playKnock: () => {},
}));

const pod = { id: 'pod', x0: 0, y0: 0, x1: 200, y1: 200, area: 40_000 };

function deps(over: Partial<MeetingPiecesDeps>): MeetingPiecesDeps {
  return {
    elements: [],
    zones: [pod],
    walkers: [],
    inMode: true,
    self: { x: 100, y: 100 },
    selfSeatedOn: null,
    doNotDisturb: false,
    ...over,
  };
}

const letIn = () =>
  actions
    .at(-1)!
    .actions.find((a) => a.label === 'Let In')!
    .onSelect();

describe('Let In', () => {
  it('stands you up when you sat down after the knock came', () => {
    actions.length = 0;
    const standUp = vi.fn();
    const send = vi.fn();
    const { rerender } = renderHook((d: MeetingPiecesDeps) => useMeetingPieces(d), {
      initialProps: deps({ standUp, send }),
    });
    receiveKnockOp('sam', { kind: 'avatar-knock', tabId: 't', roomId: 'pod' });
    rerender(deps({ standUp, send, selfSeatedOn: 'pod' }));
    letIn();
    expect(standUp).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'avatar-knock-answer', targetId: 'sam', answer: 'in' }),
    );
  });

  it('leaves you be when you stood up after the knock came', () => {
    actions.length = 0;
    const standUp = vi.fn();
    const { rerender } = renderHook((d: MeetingPiecesDeps) => useMeetingPieces(d), {
      initialProps: deps({ standUp, selfSeatedOn: 'pod' }),
    });
    receiveKnockOp('sam', { kind: 'avatar-knock', tabId: 't', roomId: 'pod' });
    rerender(deps({ standUp, selfSeatedOn: null }));
    letIn();
    expect(standUp).not.toHaveBeenCalled();
  });
});

// docs/specs/008-canvas/avatar-mode.md "The mini view": the knock shows there too, and one answer clears both.
describe('the mini view’s knock', () => {
  it('shows the knock with the knocker’s name, and an answer from the mini view answers once', () => {
    actions.length = 0;
    resetMiniKnock();
    const send = vi.fn();
    const sam = {
      id: 'sam',
      name: 'Sam',
      avatar: { x: 0, y: 0 },
    } as MeetingPiecesDeps['walkers'][number];
    renderHook((d: MeetingPiecesDeps) => useMeetingPieces(d), {
      initialProps: deps({ send, walkers: [sam] }),
    });
    receiveKnockOp('sam', { kind: 'avatar-knock', tabId: 't', roomId: 'pod' });
    const knock = miniKnock()!;
    expect(knock).toMatchObject({ from: 'sam', name: 'Sam' });
    knock.answer('later');
    expect(miniKnock()).toBeNull();
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'avatar-knock-answer', targetId: 'sam', answer: 'later' }),
    );
  });

  it('clears the mini view when the toast is answered', () => {
    actions.length = 0;
    resetMiniKnock();
    renderHook((d: MeetingPiecesDeps) => useMeetingPieces(d), { initialProps: deps({}) });
    receiveKnockOp('sam', { kind: 'avatar-knock', tabId: 't', roomId: 'pod' });
    expect(miniKnock()?.name).toBe('Someone');
    letIn();
    expect(miniKnock()).toBeNull();
  });
});

// docs/specs/009-elements/workday-pieces.md "Phone Booth": a booth in a room is the innermost call there, for those
// seated in it. Someone sitting in one is in the booth, not the room around it: not counted on the room's sign, and
// not knocked for it (knock.md "Being knocked").
describe('a Phone Booth inside a Room', () => {
  const room = { id: 'room', x0: 0, y0: 0, x1: 400, y1: 400, area: 160_000 };
  const booth = {
    id: 'booth',
    x0: 200,
    y0: 200,
    x1: 280,
    y1: 336,
    area: 10_880,
    seat: true as const,
  };
  const sign = {
    id: 'sign',
    type: 'shape',
    shape: 'room-sign',
    x: 40,
    y: 40,
    width: 40,
    height: 20,
  } as unknown as MeetingPiecesDeps['elements'][number];
  const inBooth = { x: 240, y: 268 };

  it('does not knock someone seated in the booth for the room', () => {
    actions.length = 0;
    renderHook((d: MeetingPiecesDeps) => useMeetingPieces(d), {
      initialProps: deps({ zones: [room, booth], self: inBooth, selfSeatedOn: 'booth' }),
    });
    receiveKnockOp('jo', { kind: 'avatar-knock', tabId: 't', roomId: 'room' });
    expect(actions).toHaveLength(0);
  });

  it('does not count someone seated in the booth on the room’s sign', () => {
    const sam = {
      id: 'sam',
      name: 'Sam',
      avatar: { x: inBooth.x, y: inBooth.y, seatedOn: 'booth' },
    } as unknown as MeetingPiecesDeps['walkers'][number];
    renderHook((d: MeetingPiecesDeps) => useMeetingPieces(d), {
      initialProps: deps({ elements: [sign], zones: [room, booth], walkers: [sam], inMode: false }),
    });
    const live = meetingLive('sign');
    expect(live && 'count' in live ? live.count : -1).toBe(0);
  });
});

// knock.md "Knocking", "Being knocked": the closed pod's Knock and the answers are a person's, shown with In-Editor
// Notifications off, as the knock itself is.
describe('with In-Editor Notifications off', () => {
  it('still offers Knock at a closed pod’s door', () => {
    actions.length = 0;
    const podEl = {
      id: 'p1',
      type: 'shape',
      shape: 'office-pod',
      x: 0,
      y: 0,
      width: 176,
      height: 144,
    } as unknown as MeetingPiecesDeps['elements'][number];
    const front = podDoorFront(podEl as never);
    const sitter = (id: string) =>
      ({
        id,
        name: id,
        avatar: { x: 80, y: 80, seatedOn: 'p1' },
      }) as unknown as MeetingPiecesDeps['walkers'][number];
    renderHook((d: MeetingPiecesDeps) => useMeetingPieces(d), {
      initialProps: deps({
        elements: [podEl],
        zones: [],
        walkers: [sitter('a'), sitter('b')],
        self: { x: front.x + front.width / 2, y: front.y + front.height / 2 },
      }),
    });
    expect(actions.at(-1)?.message).toBe('This Office Pod is closed');
    expect(actions.at(-1)?.important).toBe(true);
  });

  it('still tells the knocker the answer', () => {
    infos.length = 0;
    renderHook((d: MeetingPiecesDeps) => useMeetingPieces(d), { initialProps: deps({}) });
    receiveKnockOp('sam', {
      kind: 'avatar-knock-answer',
      tabId: 't',
      roomId: 'pod',
      targetId: 'me',
      answer: 'in',
    });
    expect(infos.at(-1)).toEqual({ message: 'Someone let you in', important: true });
  });
});
