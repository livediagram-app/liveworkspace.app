// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ActivityEntry } from '@liveknowledge/api-schema';
import { automaticPresenceColour } from '@liveworkspace/settings/presence';
import { apiActivity } from '@/lib/api/knowledge';
import { RecentView } from './RecentView';

// docs/specs/030-knowledgebase/sidebar-views.md "Recent": each row's disc and name are the page header's (Work Tracker
// 1900): a person on their colour, an agent "Claude for Ada" as the sparkle on its owner's, the brand tint when its
// owner is unknown.
const chrome = { documentId: 'kb', selfParticipant: { id: 'user_a' }, sessionShareCode: null };
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useEditorChrome: (pick: (s: typeof chrome) => unknown) => pick(chrome),
  useEditorChromeStore: () => ({ get: () => chrome }),
}));
vi.mock('@/components/page-tree/select-page', () => ({ selectPage: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => toast }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const entries = vi.hoisted(() => ({ list: [] as ActivityEntry[] }));
vi.mock('@/lib/api/knowledge', async (original) => ({
  ...(await original<typeof import('@/lib/api/knowledge')>()),
  apiActivity: vi.fn(async () => ({ entries: entries.list, more: false })),
}));

const NOW = Date.now();
const row = (id: string, actor: ActivityEntry['actor'], mine = false): ActivityEntry => ({
  id,
  tab: `t${id}`,
  title: `Page ${id}`,
  kind: 'saved',
  count: 1,
  at: NOW - Number(id) * 60_000,
  actor,
  mine,
  trashed: false,
});

afterEach(cleanup);

describe('Recent rows (Work Tracker 1900)', () => {
  it('draws a person on their colour and an agent named for its owner on the owner’s', async () => {
    entries.list = [
      row('1', { name: 'Ada Lovelace', agent: false, color: '#84cc16' }),
      row('2', { name: 'Claude', agent: true, owner: 'Ada Lovelace', color: '#84cc16' }),
      row('3', { name: 'Claude', agent: true }),
      row('4', { name: 'Ada Lovelace', agent: false }, true),
    ];
    render(<RecentView now={NOW} />);
    const person = await screen.findByRole('button', { name: /Page 1/ });
    expect(person.textContent).toContain('Ada Lovelace · Edited');
    const disc = (b: HTMLElement) => b.querySelector<HTMLElement>('[aria-hidden]')!;
    expect(disc(person).style.getPropertyValue('--identity')).toBe('#84cc16');
    expect(disc(person).textContent).toBe('AL');

    const agent = screen.getByRole('button', { name: /Page 2/ });
    expect(agent.textContent).toContain('Claude for Ada Lovelace · Edited');
    expect(disc(agent).style.getPropertyValue('--identity')).toBe('#84cc16');
    expect(disc(agent).querySelector('svg')).not.toBeNull();

    // An agent whose owner nobody can name: its own name, the brand tint, still the sparkle.
    const unknown = screen.getByRole('button', { name: /Page 3/ });
    expect(unknown.textContent).toContain('Claude · Edited');
    expect(disc(unknown).style.getPropertyValue('--identity')).toBe('');
    expect(disc(unknown).className).toContain('bg-brand-100');

    // The caller's own row says "You", on the colour Automatic picks when they chose none.
    const mine = screen.getByRole('button', { name: /Page 4/ });
    expect(mine.textContent).toContain('You · Edited');
    expect(disc(mine).style.getPropertyValue('--identity')).toBe(
      automaticPresenceColour('Ada Lovelace').value,
    );
  });
});

describe('Show More', () => {
  it('asks for the rows under the last one, by its time and id, as many share one moment', async () => {
    entries.list = [row('1', { name: 'Ada Lovelace', agent: false })];
    vi.mocked(apiActivity).mockResolvedValueOnce({ entries: entries.list, more: true });
    render(<RecentView now={NOW} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Show More' }));
    expect(vi.mocked(apiActivity).mock.lastCall?.[2]).toEqual({ before: entries.list[0] });
  });

  it('says so when older rows could not be read', async () => {
    entries.list = [row('1', { name: 'Ada Lovelace', agent: false })];
    vi.mocked(apiActivity).mockResolvedValueOnce({ entries: entries.list, more: true });
    render(<RecentView now={NOW} />);
    vi.mocked(apiActivity).mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(await screen.findByRole('button', { name: 'Show More' }));
    await act(async () => {});
    expect(toast.error).toHaveBeenCalledWith('Older changes could not load. Try again.');
  });
});

describe('Reading again', () => {
  const focus = () =>
    act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

  it('says it could not load however often that fails, never that nothing changed', async () => {
    vi.mocked(apiActivity).mockRejectedValueOnce(new Error('offline'));
    render(<RecentView now={NOW} />);
    expect(await screen.findByText(/Recent could not load/)).toBeTruthy();
    vi.mocked(apiActivity).mockRejectedValueOnce(new Error('offline'));
    await focus();
    expect(screen.getByText(/Recent could not load/)).toBeTruthy();
    expect(screen.queryByText(/Nothing has changed/)).toBeNull();
  });

  it('starts over from the newest when more is new than one read holds', async () => {
    const ada = { name: 'Ada Lovelace', agent: false };
    vi.mocked(apiActivity).mockResolvedValueOnce({ entries: [row('9', ada)], more: false });
    render(<RecentView now={NOW} />);
    await screen.findByRole('button', { name: /Page 9/ });
    // Pages 3 to 8 changed too, and are not in this read.
    vi.mocked(apiActivity).mockResolvedValueOnce({
      entries: [row('1', ada), row('2', ada)],
      more: true,
    });
    await focus();
    expect(screen.getByRole('button', { name: /Page 2/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Page 9/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Show More' })).toBeTruthy();
  });
});
