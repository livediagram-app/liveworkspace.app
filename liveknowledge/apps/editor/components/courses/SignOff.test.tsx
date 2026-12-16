// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { CourseResponse, LearnerQuestion } from '@liveknowledge/api-schema';
import { stepOf } from '@/lib/knowledge-ask/course-address';
import { QuestionAnswer } from './QuestionAnswer';
import { SignOffAsks } from './SignOffAsks';
import { SIGN_OFF_POLL_MS, signsOnStep, useSignOffPoll, waitsOnSignOff } from './useSignOffPoll';

// A Sign-off in Study (courses.md "Sign-off", Work Tracker 1880): its signer sees who is waiting and signs off or
// declines with a note in place; the learner sees a decline's note and asks again, and Signed Off once it lands.

const NOW = Date.UTC(2026, 11, 16, 12);
const signOff = (over: Partial<LearnerQuestion> = {}): LearnerQuestion => ({
  id: 'q1',
  step: 's1',
  prompt: 'Set up your laptop',
  status: 'live',
  author: { kind: 'person' },
  body: { style: 'sign_off', signerName: 'Priya', what: 'The laptop is set up' },
  ...over,
});
const ASKS = [
  { ask: 'a1', name: 'Vic Lee', color: '#0ea5e9', at: NOW - 2 * 3_600_000 },
  { ask: 'a2', name: 'Bo Chen', at: NOW - 25 * 60_000 },
];

describe('SignOffAsks', () => {
  it('lists who is waiting, oldest first, and signs one off', () => {
    const onAnswer = vi.fn();
    render(
      <SignOffAsks
        asks={ASKS}
        what="The laptop is set up"
        busy={null}
        onAnswer={onAnswer}
        now={NOW}
      />,
    );
    expect(screen.getByText('You confirm:')).toBeTruthy();
    expect(screen.getByText('2 people')).toBeTruthy();
    expect(screen.getByText('Asked 2 hours ago')).toBeTruthy();
    expect(screen.getByText('Asked 25 min ago')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sign off for Vic Lee' }));
    expect(onAnswer).toHaveBeenCalledWith({ ask: 'a1', mark: 'right' });
  });

  it('declines in place with a note, or with none, and Cancel keeps it waiting', async () => {
    const onAnswer = vi.fn();
    render(
      <SignOffAsks
        asks={ASKS}
        what="The laptop is set up"
        busy={null}
        onAnswer={onAnswer}
        now={NOW}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Decline Bo Chen’s sign-off' }));
    const note = await screen.findByRole('textbox', { name: /What still needs doing/ });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Decline Bo Chen’s sign-off' }));
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: '  VPN first  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(onAnswer).toHaveBeenLastCalledWith({ ask: 'a2', mark: 'wrong', note: 'VPN first' });
    expect(note).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Decline Vic Lee’s sign-off' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }));
    expect(onAnswer).toHaveBeenLastCalledWith({ ask: 'a1', mark: 'wrong' });
  });

  it('says nobody is waiting yet, and holds every button while one ask is answered', () => {
    const { rerender } = render(
      <SignOffAsks asks={[]} what="x" busy={null} onAnswer={() => {}} now={NOW} />,
    );
    expect(screen.getByText('nobody yet')).toBeTruthy();
    rerender(<SignOffAsks asks={ASKS} what="x" busy="a1" onAnswer={() => {}} now={NOW} />);
    const bo = screen.getByRole<HTMLButtonElement>('button', { name: 'Sign off for Bo Chen' });
    expect(bo.disabled).toBe(true);
  });
});

describe('QuestionAnswer, a Sign-off', () => {
  it('shows its signer who is waiting rather than an ask of their own', () => {
    const onSignOff = vi.fn();
    render(
      <QuestionAnswer
        question={signOff({ waiting: ASKS })}
        number={1}
        busy={false}
        onAnswer={() => {}}
        onSignOff={onSignOff}
      />,
    );
    expect(screen.getByText('You sign this off.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ask for Sign-off' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Sign off for Bo Chen' }));
    expect(onSignOff).toHaveBeenCalledWith({ ask: 'a2', mark: 'right' });
  });

  it('asks, then shows a decline’s note and asks again', () => {
    const onAnswer = vi.fn();
    const { rerender } = render(
      <QuestionAnswer question={signOff()} number={1} busy={false} onAnswer={onAnswer} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ask for Sign-off' }));
    expect(onAnswer).toHaveBeenCalledWith({ style: 'sign_off', request: true });
    rerender(
      <QuestionAnswer
        question={signOff({
          mine: {
            answer: { style: 'sign_off', request: true },
            mark: 'wrong',
            tries: 1,
            at: 1,
            note: 'VPN first',
          },
        })}
        number={1}
        busy={false}
        onAnswer={onAnswer}
      />,
    );
    expect(screen.getByText('Not signed off yet.')).toBeTruthy();
    expect(screen.getByText('“VPN first”')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try Again' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ask Again' }));
    expect(onAnswer).toHaveBeenCalledTimes(2);
  });

  it('says a decline with no note in words, and a sign-off that landed', () => {
    const { rerender } = render(
      <QuestionAnswer
        question={signOff({
          mine: { answer: { style: 'sign_off', request: true }, mark: 'wrong', tries: 1, at: 1 },
        })}
        number={1}
        busy={false}
        onAnswer={() => {}}
      />,
    );
    expect(screen.getByText('Priya declined it for now. Ask again once it’s done.')).toBeTruthy();
    rerender(
      <QuestionAnswer
        question={signOff({
          mine: { answer: { style: 'sign_off', request: true }, mark: 'right', tries: 2, at: 2 },
        })}
        number={1}
        busy={false}
        onAnswer={() => {}}
      />,
    );
    expect(screen.getByText('Signed off by Priya.')).toBeTruthy();
  });
});

describe('waitsOnSignOff and stepOf', () => {
  const course = (questions: LearnerQuestion[]) => ({ questions }) as unknown as CourseResponse;
  it('waits only on a sign-off of the learner’s own that is waiting', () => {
    const waiting = { answer: { style: 'sign_off', request: true }, tries: 1, at: 1 } as const;
    expect(waitsOnSignOff(null)).toBe(false);
    expect(waitsOnSignOff(course([signOff()]))).toBe(false);
    expect(waitsOnSignOff(course([signOff({ mine: { ...waiting, mark: 'waiting' } })]))).toBe(true);
    expect(waitsOnSignOff(course([signOff({ mine: { ...waiting, mark: 'right' } })]))).toBe(false);
  });

  it('polls for the signer only on a step holding a Sign-off they sign', () => {
    expect(signsOnStep(null, 's1')).toBe(false);
    expect(signsOnStep(course([signOff({ waiting: [] })]), null)).toBe(false);
    expect(signsOnStep(course([signOff({ waiting: [] })]), 's1')).toBe(true);
    expect(signsOnStep(course([signOff({ waiting: [] })]), 's2')).toBe(false);
    // The learner's own Sign-off carries no waiting list.
    expect(signsOnStep(course([signOff()]), 's1')).toBe(false);
  });

  it('reads a step asked for in the address, and nothing that is no id', () => {
    expect(stepOf('?view=courses&course=c1&step=s-1_a')).toBe('s-1_a');
    expect(stepOf('?view=courses&course=c1')).toBeNull();
    expect(stepOf('?step=../x')).toBeNull();
  });
});

describe('useSignOffPoll', () => {
  it('reads every 30 seconds while active and shown, again when shown, and stops when done', () => {
    vi.useFakeTimers();
    let state: DocumentVisibilityState = 'visible';
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => state);
    const read = vi.fn();
    const { rerender, unmount } = renderHook(({ on }) => useSignOffPoll(on, read), {
      initialProps: { on: false },
    });
    act(() => void vi.advanceTimersByTime(SIGN_OFF_POLL_MS));
    expect(read).not.toHaveBeenCalled();
    rerender({ on: true });
    act(() => void vi.advanceTimersByTime(SIGN_OFF_POLL_MS));
    expect(read).toHaveBeenCalledTimes(1);
    // Hidden: no reads; shown again: one at once.
    state = 'hidden';
    act(() => void vi.advanceTimersByTime(SIGN_OFF_POLL_MS));
    expect(read).toHaveBeenCalledTimes(1);
    state = 'visible';
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(read).toHaveBeenCalledTimes(2);
    unmount();
    act(() => void vi.advanceTimersByTime(SIGN_OFF_POLL_MS));
    expect(read).toHaveBeenCalledTimes(2);
    visibility.mockRestore();
    vi.useRealTimers();
  });
});
