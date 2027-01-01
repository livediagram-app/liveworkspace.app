// @vitest-environment jsdom
// What AI drafts, and that nothing is sent or kept before it is asked for (livepeople/docs/specs/014-ai/ai-help.md).
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FULL, onScreen } from '@/test/on-screen';
import { PrepareWithAi, ReviewWithAi, TidyWithAi } from './AiDraft';

const net = vi.hoisted(() => ({ ask: vi.fn() }));
vi.mock('@/lib/person/client', async (real) => ({
  ...(await real<object>()),
  askPerson: net.ask,
}));
beforeEach(() => void net.ask.mockReset());
afterEach(cleanup);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const answers = (draft: unknown) => net.ask.mockResolvedValue({ ok: true, body: { draft } });
const asked = () => net.ask.mock.calls[0]?.at(-1) as Record<string, unknown>;
const NOTES = 'Talked about the launch and what she needs next.';

describe('preparing for a catchup', () => {
  it('says what it sends first, then keeps a point as a reminder', async () => {
    answers({ points: ['Ask how the launch felt'] });
    const page = onScreen(<PrepareWithAi />, { file: FULL });
    press('Prepare With AI');
    expect(screen.getByText(/Their name and email are not added/)).toBeTruthy();
    expect(net.ask).not.toHaveBeenCalled();
    press('Ask AI');
    expect(await screen.findByText('Ask how the launch felt')).toBeTruthy();
    press('Add Reminder');
    await waitFor(() =>
      expect(page.file().reminders.map((r) => r.text)).toContain('Ask how the launch felt'),
    );
    expect(screen.getByRole('button', { name: 'Added' }).hasAttribute('disabled')).toBe(true);
    press('Done');
    expect(screen.getByRole('button', { name: 'Prepare With AI' })).toBeTruthy();
  });

  it('offers the reminder again when it wasn’t kept', async () => {
    answers({ points: ['Ask how the launch felt'] });
    const page = onScreen(<PrepareWithAi />, { file: FULL });
    press('Prepare With AI');
    press('Ask AI');
    await screen.findByText('Ask how the launch felt');
    page.refuseWith({ status: 500, body: {} });
    press('Add Reminder');
    await waitFor(() => expect(page.asked).toHaveLength(1));
    expect(await screen.findByRole('button', { name: 'Add Reminder' })).toBeTruthy();
  });

  it('is offered to nobody who can’t change the file, and not before there is a record', () => {
    onScreen(<PrepareWithAi />, { file: FULL, level: 'view' });
    onScreen(<PrepareWithAi />);
    expect(screen.queryByRole('button', { name: 'Prepare With AI' })).toBeNull();
  });

  it('asks someone kept only here to sync first', () => {
    onScreen(<PrepareWithAi />, { file: FULL, offline: true });
    press('Prepare With AI');
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(net.ask).not.toHaveBeenCalled();
  });

  it('drops an answer that comes after Cancel', async () => {
    let answer: (said: unknown) => void = () => {};
    net.ask.mockReturnValue(new Promise((done) => (answer = done)));
    onScreen(<PrepareWithAi />, { file: FULL });
    press('Prepare With AI');
    press('Ask AI');
    press('Cancel');
    answer({ ok: true, body: { draft: { points: ['Too late'] } } });
    await Promise.resolve();
    expect(screen.queryByText('Too late')).toBeNull();
    expect(screen.getByRole('button', { name: 'Prepare With AI' })).toBeTruthy();
  });
});

describe('tidying notes', () => {
  const draft = {
    headline: 'Ready for the next one',
    parts: [{ heading: 'Launch', text: 'It went well.' }],
    themes: ['Growth'],
    actions: [{ text: 'Find a project' }],
  };
  it('shows the draft, and hands it over only when it is taken', async () => {
    answers(draft);
    const take = vi.fn();
    onScreen(<TidyWithAi notes={NOTES} onTake={take} />, { file: FULL });
    press('Tidy Notes With AI');
    press('Ask AI');
    expect(await screen.findByText('Ready for the next one')).toBeTruthy();
    expect(screen.getByText('Themes: Growth')).toBeTruthy();
    expect(asked()).toMatchObject({ kind: 'notes', notes: NOTES });
    expect(take).not.toHaveBeenCalled();
    press('Use This');
    expect(take).toHaveBeenCalledWith(draft);
  });

  it('says when nobody agreed to anything', async () => {
    answers({ ...draft, actions: [] });
    const take = vi.fn();
    onScreen(<TidyWithAi notes={NOTES} actionsOnly onTake={take} />, { file: FULL });
    press('Find Actions With AI');
    press('Ask AI');
    expect(await screen.findByText(/No one said they would do anything/)).toBeTruthy();
    press('Close');
    expect(take).not.toHaveBeenCalled();
  });

  it('won’t send notes that are too long, and isn’t offered for a few words', () => {
    onScreen(<TidyWithAi notes={'a'.repeat(12_001)} onTake={vi.fn()} />, { file: FULL });
    press('Tidy Notes With AI');
    expect(screen.getByText(/too long for AI/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ask AI' }).hasAttribute('disabled')).toBe(true);
    cleanup();
    onScreen(<TidyWithAi notes="Short" onTake={vi.fn()} />, { file: FULL });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('passes on why it was refused', async () => {
    net.ask.mockResolvedValue({ ok: false, status: 429, body: { message: 'Used up for today.' } });
    onScreen(<TidyWithAi notes={NOTES} onTake={vi.fn()} />, { file: FULL });
    press('Tidy Notes With AI');
    press('Ask AI');
    expect(await screen.findByText('Used up for today.')).toBeTruthy();
  });
});

describe('drafting a review', () => {
  const content = {
    start: '2026-07-01',
    end: '2026-09-30',
    summary: '',
    strengths: 'Mine, already written',
    improve: '',
    goals: '',
  };
  it('offers only the parts that are still empty', async () => {
    answers({ summary: 'A strong quarter.', strengths: 'Not this', improve: '', goals: '' });
    const take = vi.fn();
    onScreen(<ReviewWithAi content={content} onTake={take} />, { file: FULL });
    press('Draft With AI');
    press('Ask AI');
    expect(await screen.findByText('A strong quarter.')).toBeTruthy();
    expect(screen.queryByText('Not this')).toBeNull();
    expect(asked()).toMatchObject({ kind: 'review', start: '2026-07-01', end: '2026-09-30' });
    press('Use This');
    expect(take).toHaveBeenCalledWith({ summary: 'A strong quarter.' });
  });

  it('says when the records hold nothing for them', async () => {
    answers({ summary: '', strengths: '', improve: '', goals: '' });
    onScreen(<ReviewWithAi content={content} onTake={vi.fn()} />, { file: FULL });
    press('Draft With AI');
    press('Ask AI');
    expect(await screen.findByText(/say nothing for the parts/)).toBeTruthy();
    press('Close');
  });
});
