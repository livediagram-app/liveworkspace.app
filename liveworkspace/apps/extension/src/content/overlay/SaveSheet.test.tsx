import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Place } from '../../shared/places';
import { RpcError } from '../../shared/rpc';
import { readSettings, writeSettings } from '../../shared/settings';
import { resetChrome } from '../../test/setup';
import { SaveSheet } from './SaveSheet';

const rpc = vi.hoisted(() => ({
  places: vi.fn(),
  send: vi.fn(),
  summarise: vi.fn(),
  signIn: vi.fn(),
}));
vi.mock('../../ui/rpc', () => ({ rpc }));

const page = {
  title: 'Pricing · Northwind',
  url: 'https://www.northwind.example/pricing',
  text: 'Team is £8 a seat.',
  selection: false,
};
const todo: Place = {
  kind: 'card',
  itemId: 'plan1',
  title: 'Q1 Launch Plan',
  part: 'todo',
  partName: 'To do',
};
const doing: Place = { ...todo, part: 'doing', partName: 'Doing' };
const competitors: Place = {
  kind: 'knowledge',
  itemId: 'kb1',
  title: 'Market',
  part: 'p7',
  partName: 'Competitors',
};

function setup(props: Partial<Parameters<typeof SaveSheet>[0]> = {}) {
  const handlers = { onClose: vi.fn(), onSaved: vi.fn() };
  render(
    <SaveSheet
      layout="modal"
      mode="capture"
      appearance="light"
      page={page}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

beforeEach(() => {
  resetChrome();
  rpc.places.mockImplementation(async ({ kind, q }: { kind: string; q?: string }) => {
    const all = kind === 'card' ? [todo, doing] : kind === 'knowledge' ? [competitors] : [];
    return q
      ? all.filter((p) => `${p.title} ${p.partName}`.toLowerCase().includes(q.toLowerCase()))
      : all;
  });
  rpc.summarise.mockResolvedValue('Northwind’s Team plan is £8 a seat.');
  rpc.send.mockResolvedValue({
    link: 'https://www.liveplanner.app/p/plan1',
    label: 'Q1 Launch Plan › Doing',
    undo: { card: 'c9' },
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const placeButton = () =>
  screen.getByRole('button', { expanded: false, name: /Q1 Launch Plan|Finding|No |Market/ });

describe('SaveSheet', () => {
  it('says when the places didn’t load, never that there are none, and tries again', async () => {
    rpc.places.mockRejectedValueOnce(new RpcError('failed', 'busy'));
    setup();
    expect(await screen.findByText('Your plans didn’t load.')).toBeTruthy();
    expect(screen.queryByText(/No plans/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Q1 Launch Plan › To do')).toBeTruthy();
    // The list itself, searched.
    rpc.places.mockRejectedValue(new RpcError('offline', 'offline'));
    fireEvent.click(placeButton());
    expect(await screen.findByText('Your plans didn’t load.')).toBeTruthy();
    expect(screen.queryByText(/No plans/)).toBeNull();
  });

  it('offers every kind of place with its app, starting on the first place of the kind', async () => {
    setup();
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual([
      'Card',
      'Knowledge Page',
      'Design',
      'Diagram',
      'Doc',
    ]);
    expect(await screen.findByText('Q1 Launch Plan › To do')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save to Q1 Launch Plan' })).toBeTruthy();
  });

  it('starts on the place last used for the kind', async () => {
    await writeSettings({
      lastPlaces: { card: { itemId: 'plan1', title: 'Q1 Launch Plan', extra: 'doing' } },
    });
    setup();
    expect(await screen.findByText('Q1 Launch Plan › Doing')).toBeTruthy();
  });

  it('writes an AI summary the person can edit, and leaves it out when turned off', async () => {
    setup();
    const summary = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'AI summary' });
    expect(rpc.summarise).toHaveBeenCalledWith({
      title: page.title,
      url: page.url,
      text: page.text,
    });
    expect(summary.value).toBe('Northwind’s Team plan is £8 a seat.');
    fireEvent.change(summary, { target: { value: 'Ours costs more.' } });
    const toggle = screen.getByRole('switch', { name: 'Add an AI Summary' });
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByRole('textbox', { name: 'AI summary' })).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'AI summary' }).value).toBe(
      'Ours costs more.',
    );
    expect(rpc.summarise).toHaveBeenCalledTimes(1);
  });

  it('saves the picture, note, summary and link to the chosen place, and remembers it', async () => {
    const image = { dataUrl: 'data:image/png;base64,AA', width: 576, height: 332 };
    const { onSaved } = setup({ getImage: () => image });
    await screen.findByText('Q1 Launch Plan › To do');
    fireEvent.click(placeButton());
    fireEvent.change(screen.getByRole('combobox', { name: 'Find a card' }), {
      target: { value: 'doing' },
    });
    fireEvent.click(await screen.findByRole('option', { name: /Doing/ }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Ours are extra' },
    });
    await screen.findByRole('textbox', { name: 'AI summary' });
    fireEvent.click(screen.getByRole('button', { name: 'Save to Q1 Launch Plan' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(rpc.send).toHaveBeenCalledWith({
      place: doing,
      payload: {
        title: page.title,
        url: page.url,
        quote: null,
        note: 'Ours are extra',
        summary: 'Northwind’s Team plan is £8 a seat.',
        image,
      },
    });
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({ label: 'Q1 Launch Plan › Doing' }),
      doing,
    );
    expect((await readSettings()).lastPlaces.card).toEqual({
      itemId: 'plan1',
      title: 'Q1 Launch Plan',
      extra: 'doing',
    });
  });

  it('moves between kinds, each with its own places', async () => {
    setup({ mode: 'clip', quote: 'AI asks included' });
    await screen.findByText('Q1 Launch Plan › To do');
    expect(screen.getByText('AI asks included')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Knowledge Page' }));
    expect(await screen.findByText('Market › Competitors')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Design' }));
    expect(await screen.findByText('No designs to save to yet')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(true);
  });

  it('never offers the last kind’s place when this kind’s can’t be read', async () => {
    setup();
    await screen.findByText('Q1 Launch Plan › To do');
    rpc.places.mockRejectedValue(new RpcError('failed', 'down'));
    fireEvent.click(screen.getByRole('radio', { name: 'Design' }));
    expect(await screen.findByText('Your designs didn’t load.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(true);
  });

  it('picks a place with the keyboard and closes the list with Escape alone', async () => {
    const { onClose } = setup();
    await screen.findByText('Q1 Launch Plan › To do');
    fireEvent.click(placeButton());
    const find = screen.getByRole('combobox', { name: 'Find a card' });
    await screen.findByRole('option', { name: /Doing/ });
    fireEvent.keyDown(find, { key: 'ArrowDown' });
    fireEvent.keyDown(find, { key: 'Enter' });
    expect(await screen.findByText('Q1 Launch Plan › Doing')).toBeTruthy();
    fireEvent.click(placeButton());
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Find a card' }), { key: 'Escape' });
    expect(screen.queryByRole('combobox', { name: 'Find a card' })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('answers a quick Enter in the list by the words typed', async () => {
    setup();
    await screen.findByText('Q1 Launch Plan › To do');
    fireEvent.click(placeButton());
    const find = screen.getByRole('combobox', { name: 'Find a card' });
    await screen.findByRole('option', { name: /Doing/ });
    fireEvent.change(find, { target: { value: 'doing' } });
    fireEvent.keyDown(find, { key: 'Enter' });
    expect(screen.getByRole('combobox', { name: 'Find a card' })).toBeTruthy();
    expect(await screen.findByText('Q1 Launch Plan › Doing')).toBeTruthy();
  });

  it('says why a save failed and lets the person try again', async () => {
    rpc.send.mockRejectedValueOnce(new RpcError('failed', 'boom'));
    const { onSaved } = setup();
    await screen.findByText('Q1 Launch Plan › To do');
    fireEvent.click(screen.getByRole('button', { name: 'Save to Q1 Launch Plan' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'It could not be saved to Q1 Launch Plan. Try again.',
    );
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Note' }), {
      key: 'Enter',
      ctrlKey: true,
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });

  it('opens with the note focused, and Escape closes the modal', async () => {
    const { onClose } = setup();
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Note' }));
    // An input method's Escape drops a word, never the sheet and the note.
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Note' }), {
      key: 'Escape',
      isComposing: true,
    });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Note' }), { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
    await screen.findByText('Q1 Launch Plan › To do');
  });

  it('stays open for an Escape that drops an input method’s word', () => {
    const { onClose } = setup();
    const note = screen.getByRole('textbox', { name: 'Note' });
    fireEvent.keyDown(note, { key: 'Escape', isComposing: true });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('asks the person to sign in when signed out', async () => {
    rpc.places.mockRejectedValue(new RpcError('signed_out', 'Sign in'));
    setup();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign In' }));
    expect(rpc.signIn).toHaveBeenCalled();
  });

  it('offers to try the summary again when it could not be written', async () => {
    rpc.summarise.mockRejectedValueOnce(new RpcError('failed', 'no'));
    setup();
    fireEvent.click(await screen.findByRole('button', { name: 'Try Again' }));
    expect(
      (await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'AI summary' })).value,
    ).toContain('£8');
  });
});
