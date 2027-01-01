// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FULL, onScreen } from '@/test/on-screen';
import { CatchupDrawer } from './CatchupDrawer';
import { InForm } from './Form';
import { WriteWithAi } from './WriteWithAi';

const net = vi.hoisted(() => ({ ask: vi.fn() }));
vi.mock('@/lib/person/client', async (real) => ({
  ...(await real<object>()),
  askPerson: net.ask,
}));
beforeEach(() => void net.ask.mockReset());
afterEach(cleanup);
const wrote = (text: string) => ({ ok: true, body: { draft: { text } } });
const AI = /^Generate Notes With AI/;

function Notes({ start }: { start: string }) {
  const [text, setText] = useState(start);
  return (
    <WriteWithAi field="meeting" name="Notes" text={text} onText={setText}>
      <textarea aria-label="Notes" value={text} onChange={(e) => setText(e.target.value)} />
    </WriteWithAi>
  );
}
const notes = () => screen.getByLabelText<HTMLTextAreaElement>('Notes').value;

it('writes the field, and Undo puts back what was there', async () => {
  net.ask.mockResolvedValue(wrote('Tidier words'));
  onScreen(<Notes start="rough words" />, { file: FULL });
  fireEvent.click(screen.getByRole('button', { name: AI }));
  await waitFor(() => expect(notes()).toBe('Tidier words'));
  fireEvent.click(await screen.findByRole('button', { name: /^Undo/ }));
  await waitFor(() => expect(notes()).toBe('rough words'));
});

it('asks for nothing when the words are more than AI reads, and keeps them all', async () => {
  const long = 'a'.repeat(12_001);
  onScreen(<Notes start={long} />, { file: FULL });
  fireEvent.click(screen.getByRole('button', { name: AI }));
  expect(await screen.findByText(/too long for AI/)).toBeTruthy();
  expect(net.ask).not.toHaveBeenCalled();
  expect(notes()).toBe(long);
});

it('keeps what was typed when the answer fails', async () => {
  net.ask.mockRejectedValue(new Error('offline'));
  onScreen(<Notes start="rough words" />, { file: FULL });
  fireEvent.click(screen.getByRole('button', { name: AI }));
  expect(await screen.findByText(/didn’t work/)).toBeTruthy();
  expect(notes()).toBe('rough words');
});

it('offers the account to someone kept only here, warning first about a form that isn’t saved', async () => {
  onScreen(
    <InForm value>
      <Notes start="rough words" />
    </InForm>,
    { file: FULL, offline: true },
  );
  fireEvent.click(screen.getByRole('button', { name: AI }));
  expect(await screen.findByRole('dialog', { name: 'Leave This Form?' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(net.ask).not.toHaveBeenCalled();
});

it('never shares a topic again that stopped being shared while AI was writing', async () => {
  let answer: (said: unknown) => void = () => {};
  net.ask.mockReturnValue(new Promise((done) => (answer = done)));
  const page = onScreen(<CatchupDrawer recordId="c2" onClose={vi.fn()} />, { file: FULL });
  fireEvent.click(screen.getByRole('button', { name: /^Generate Next Role With AI/ }));
  fireEvent.click(screen.getByRole('switch', { name: 'Share in Summary' }));
  answer(wrote('Written'));
  await waitFor(() =>
    expect(screen.getByLabelText<HTMLTextAreaElement>('Notes on Next Role').value).toBe('Written'),
  );
  await waitFor(() =>
    expect(page.file().records.find((r) => r.id === 'c2')?.record).toMatchObject({
      parts: [{ text: 'Written', shared: false }],
    }),
  );
});
