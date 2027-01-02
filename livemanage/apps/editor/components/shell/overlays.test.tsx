// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FULL, onScreen, wide, wrongOn } from '@/test/on-screen';
import { Overlays } from './Overlays';

const net = vi.hoisted(() => ({
  ask: vi.fn(),
  actions: vi.fn<() => Promise<unknown>>(),
  removed: vi.fn(async () => {}),
  saved: [] as { name: string; text: Promise<string> }[],
}));
vi.mock('@/lib/person/client', async (real) => ({
  ...(await real<object>()),
  askPerson: net.ask,
}));
vi.mock('@liveworkspace/ui/download-blob', () => ({
  downloadBlob: (blob: Blob, name: string) => net.saved.push({ name, text: blob.text() }),
}));

beforeEach(() => {
  net.ask.mockReset();
  net.actions.mockReset();
  net.saved.length = 0;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('a record', () => {
  it('is written once it has a title, on the day it is about', async () => {
    const page = onScreen(<Overlays />, {
      over: { kind: 'record', record: 'performance', id: null },
    });
    const add = screen.getByRole('button', { name: 'Add Performance' });
    fireEvent.click(add);
    expect(wrongOn(screen.getByLabelText('What Happened'))).toBe('Say what happened.');
    expect(page.asked).toEqual([]);
    press('Bad');
    type(/What|Title/, 'Missed the handover');
    type('Notes', 'No notes were left');
    fireEvent.click(add);
    await waitFor(() => expect(page.opened).toEqual([null]));
    expect(page.file().records.map((r) => r.record)).toEqual([
      expect.objectContaining({
        kind: 'performance',
        date: '2026-10-05',
        title: 'Missed the handover',
        good: false,
        text: 'No notes were left',
      }),
    ]);
  });

  it('is changed, and never over a newer one unseen', async () => {
    const page = onScreen(<Overlays />, {
      file: FULL,
      over: { kind: 'record', record: 'meeting', id: 'm1' },
    });
    type('Notes', 'Mine');
    press('Save');
    await waitFor(() => expect(page.opened).toEqual([null]));
    expect(page.file().records.find((r) => r.id === 'm1')?.record).toMatchObject({ text: 'Mine' });
    expect(page.asked.at(-1)?.body).toMatchObject({ version: 1 });
  });

  it('a viewer reads one with nothing to press', () => {
    onScreen(<Overlays />, {
      file: FULL,
      level: 'view',
      over: { kind: 'record', record: 'performance', id: 'p1' },
    });
    expect(screen.getByRole('group', { name: /Performance about/ }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(screen.queryByRole('button', { name: /^Save|Delete/ })).toBeNull();
  });

  it.each([
    ['c2', 'Delete This Catchup?', /2 actions go with it/],
    ['n1', 'Delete This Comment?', /undone|undo/],
  ])('%s is only deleted once that is confirmed', async (id, title, says) => {
    const page = onScreen(<Overlays />, { file: FULL, over: { kind: 'delete-record', id } });
    const dialog = screen.getByRole('dialog', { name: title });
    expect(dialog.textContent).toMatch(says);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(page.file().records.some((r) => r.id === id)).toBe(false));
  });
});

describe('Details', () => {
  it('saves the name, the email and how often, and nothing of the style', async () => {
    const page = onScreen(<Overlays />, { over: { kind: 'details' } });
    type('Name', 'Priya N');
    type('Team', 'Storefront');
    type(/^Email/, 'priya@example.com');
    press('Weekly');
    press(/^Save/);
    await waitFor(() => expect(page.opened).toEqual([null]));
    expect(page.file()).toMatchObject({
      name: 'Priya N',
      details: { email: 'priya@example.com', rhythm: 'weekly' },
    });
    // Only what was changed here goes, so what someone else changed meanwhile stays.
    expect(page.asked[0]!.body).toEqual({
      name: 'Priya N',
      details: { email: 'priya@example.com', rhythm: 'weekly', team: 'Storefront' },
    });
  });

  it('says so beside the email when it is not a whole one', async () => {
    const page = onScreen(<Overlays />, { file: FULL, over: { kind: 'details' } });
    type(/^Email/, 'priya@');
    fireEvent.submit(screen.getByLabelText('Name').closest('form')!);
    expect(wrongOn(screen.getByLabelText(/^Email/))).toBe('Type the whole email address.');
    expect(document.activeElement).toBe(screen.getByLabelText(/^Email/));
    expect(page.file().details.email).toBeNull();
  });
});

describe('a form someone else changed meanwhile', () => {
  const SOLO = {
    id: 'a1',
    addedAt: 1,
    addedBy: { name: 'Sam Okafor', agent: null },
    record: {
      kind: 'action' as const,
      date: '2026-10-01',
      actions: [
        { id: 'z', text: 'Send the draft', due: null, doneOn: null, assignee: null },
      ] as const,
    },
  };
  it('asks whose to keep, and saves over theirs only when told to', async () => {
    const page = onScreen(<Overlays />, {
      file: { ...FULL, records: [structuredClone(SOLO) as never] },
      over: { kind: 'action', id: 'a1' },
    });
    type('What Will Be Done', 'Mine');
    await page.someoneElse('PUT', 'records/a1', {
      version: 1,
      record: { ...SOLO.record, actions: [{ ...SOLO.record.actions[0], text: 'Theirs' }] },
    });
    expect(screen.getByRole('alert').textContent).toMatch(/Someone else changed this/);
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
    press('Keep Mine');
    press('Save');
    await waitFor(() => expect(page.opened).toEqual([null]));
    expect(page.file().records[0]?.record).toMatchObject({ actions: [{ text: 'Mine' }] });
  });
});

describe('Style and the scale', () => {
  it('changes the colour and the backdrop, one at a time', async () => {
    const page = onScreen(<Overlays />, { over: { kind: 'style' } });
    press('Navy');
    await waitFor(() => expect(page.file().details.style.colour).toBe('navy'));
    press('Grid');
    await waitFor(() =>
      expect(page.file().details.style).toEqual({ colour: 'navy', backdrop: 'grid' }),
    );
  });
});

describe('starting a review', () => {
  it('counts what is in the period and opens the one it makes', async () => {
    const page = onScreen(<Overlays />, { file: FULL, over: { kind: 'review' } });
    expect(screen.getByText(/^6 records from/)).toBeTruthy();
    press('Quarter');
    expect(screen.getByText(/^6 records from/)).toBeTruthy();
    press('Start Review');
    await waitFor(() => expect(page.file().reviews).toHaveLength(1));
    expect(page.file().reviews[0]?.content).toMatchObject({
      title: 'Quarterly Review',
      end: '2026-10-05',
      rating: null,
    });
  });

  it('says what the plan allows when there are no more to start', async () => {
    const page = onScreen(<Overlays />, { over: { kind: 'review' } });
    page.refuseWith({ status: 402, body: { error: 'reviews_limit', used: 2, max: 2 } as never });
    press('Start Review');
    await waitFor(() => expect(screen.getByRole('dialog').textContent).toMatch(/2/));
    expect(page.file().reviews).toEqual([]);
  });
});

describe('the summary preview', () => {
  it('shows who it goes to and what it holds, and sends nothing', async () => {
    net.ask.mockResolvedValue({
      ok: true,
      body: {
        ok: true,
        to: 'priya@example.com',
        subject: 'From our catchup',
        text: 'Find a project',
        html: '<p>Find a project</p>',
      },
    });
    onScreen(<Overlays />, { file: FULL, over: { kind: 'summary', id: 'c2' } });
    expect(await screen.findByText('priya@example.com')).toBeTruthy();
    expect(screen.getByText('Looking at it sends nothing.')).toBeTruthy();
    expect(net.ask).toHaveBeenCalledTimes(1);
    expect(net.ask).toHaveBeenCalledWith('p1', expect.anything(), 'GET', 'summary/c2');
  });

  it.each([
    ['no_email', /no email for them/],
    ['nothing_to_send', /nothing to send/],
    ['draft', /is a draft/],
  ])('says why there is none: %s', async (why, says) => {
    net.ask.mockResolvedValue({ ok: true, body: { ok: false, why } });
    onScreen(<Overlays />, { file: FULL, over: { kind: 'summary', id: 'c2' } });
    expect(await screen.findByText(says)).toBeTruthy();
  });

  it('says when it did not load', async () => {
    net.ask.mockRejectedValue(new Error('offline'));
    onScreen(<Overlays />, { file: FULL, over: { kind: 'summary', id: 'c2' } });
    expect(await screen.findByText(/didn’t load/)).toBeTruthy();
  });
});

describe('export and the Trash', () => {
  it('says both files hold everything, and writes them', async () => {
    onScreen(<Overlays />, { file: FULL, over: { kind: 'export' } });
    expect(screen.getByText(/private notes included/)).toBeTruthy();
    press(/^livemanage File/);
    expect(net.saved[0]?.name).toBe('Priya Nair.livemanage');
    expect(JSON.parse(await net.saved[0]!.text)).toMatchObject({
      type: 'livemanage.person',
      name: 'Priya Nair',
    });
    cleanup();
    onScreen(<Overlays />, { file: FULL, over: { kind: 'export' } });
    press(/^Timeline as Markdown/);
    expect(await net.saved[1]!.text).toContain('Led the migration');
  });

  it('sets a reminder between catchups, for the next one', async () => {
    const { asked } = onScreen(<Overlays />, { over: { kind: 'reminder' } });
    fireEvent.change(screen.getByLabelText('Bring Up'), {
      target: { value: ' Ask about the course ' },
    });
    press('Add Reminder');
    await waitFor(() =>
      expect(asked).toEqual([
        {
          method: 'POST',
          path: 'reminders',
          body: { text: 'Ask about the course', doneOn: null, after: null },
        },
      ]),
    );
  });

  it('warns that someone kept only here can’t be brought back', () => {
    onScreen(<Overlays />, { offline: true, over: { kind: 'trash' } });
    expect(screen.getByText(/can’t be undone/)).toBeTruthy();
    cleanup();
    onScreen(<Overlays />, { over: { kind: 'trash' } });
    expect(screen.getByText(/from the Trash/)).toBeTruthy();
  });

  it('keeps the person when the server refuses', async () => {
    net.ask.mockResolvedValue({ ok: false, status: 403, body: { error: 'forbidden' } });
    onScreen(<Overlays />, { over: { kind: 'trash' } });
    press('Move to Trash');
    await waitFor(() => expect(net.ask).toHaveBeenCalledWith('p1', expect.anything(), 'DELETE'));
    expect(window.location.pathname).toBe('/');
  });
});

describe('sharing', () => {
  it('asks for an account copy first when they are kept only here', async () => {
    wide(1300);
    onScreen(<Overlays />, { offline: true, over: { kind: 'share' } });
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(net.ask).not.toHaveBeenCalled();
  });
});
