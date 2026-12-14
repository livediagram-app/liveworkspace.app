// @vitest-environment jsdom
// Add as a connected tab's row (connected-tabs.md "Linked from a Send to"): the switch on by default, Both ways joined
// under it, a tick for files already connected, gone for a file sent into itself; the read aborted when another
// destination is picked; nothing linked when off; one way with Both ways off; off for a source the person may not
// change; both switches remembered per destination (Work Tracker 1677).
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => ({ success: vi.fn(), info: vi.fn(), warning: vi.fn() }));
const track = vi.hoisted(() => vi.fn());
vi.mock('../../hooks/ui/useToast', () => ({ useToast: () => toast }));
vi.mock('../../bindings', () => ({ workbench: { track } }));
vi.mock('../../lib/index-client', () => ({ indexClient: {} }));

import { LinkTabsOption } from './LinkTabsOption';
import { useLinkTabs } from './useLinkTabs';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
});

const client = (source = 'can', target = 'can') => ({
  linkedTabs: vi.fn().mockResolvedValue({ source, target }),
  linkTabs: vi.fn().mockResolvedValue({ source: 'made', target: 'made' }),
});

function Row({
  c,
  targetId,
  className,
}: {
  c: ReturnType<typeof client>;
  targetId: string | null;
  className?: string;
}) {
  const link = useLinkTabs({ sourceId: 'S', targetId, client: c, remember: 'slides' });
  return (
    <LinkTabsOption
      link={link}
      sourceApp="livediagram"
      targetApp="liveplanner"
      names={{ source: 'Retro', target: 'Sprint' }}
      className={className}
    />
  );
}

const main = () => screen.getByRole('switch', { name: 'Add as a connected tab' });

describe('LinkTabsOption', () => {
  it('is a switch, on by default, that turns off and lights the pair only while on', async () => {
    render(<Row c={client()} targetId={null} className="mt-2" />);
    const row = main();
    expect(row.getAttribute('aria-checked')).toBe('true');
    expect(row.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.querySelector('[data-link-tabs-pair="lit"]')).toBeTruthy();
    // Both ways, joined under it while it is on, carries the picker's spacing.
    expect(document.querySelector('[data-link-tabs-group]')!.className).toContain('mt-2');
    fireEvent.click(row);
    await waitFor(() => expect(main().getAttribute('aria-checked')).toBe('false'));
    expect(document.querySelector('[data-link-tabs-pair="dim"]')).toBeTruthy();
    expect(screen.queryByRole('switch', { name: 'Both ways' })).toBeNull();
    // The same element throughout, so focus stays on it.
    expect(main()).toBe(row);
  });

  it('offers Both ways under it, on, and says only the source gets a tab once it is off', async () => {
    render(<Row c={client()} targetId={null} />);
    const both = screen.getByRole('switch', { name: 'Both ways' });
    expect(both.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Sprint gets a tab back to Retro.')).toBeTruthy();
    expect(screen.getByText('Retro and Sprint each get a tab that opens the other.')).toBeTruthy();
    fireEvent.click(both);
    await screen.findByText('Retro gets a tab that opens Sprint.');
    expect(
      screen.getByRole('switch', { name: 'Both ways' }).getAttribute('data-link-tabs-both'),
    ).toBe('off');
  });

  it('remembers both switches for the destination', async () => {
    const first = render(<Row c={client()} targetId={null} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Both ways' }));
    await screen.findByText('Retro gets a tab that opens Sprint.');
    first.unmount();
    render(<Row c={client()} targetId={null} />);
    expect(screen.getByRole('switch', { name: 'Both ways' }).getAttribute('aria-checked')).toBe(
      'false',
    );
    fireEvent.click(main());
    await waitFor(() => expect(main().getAttribute('aria-checked')).toBe('false'));
    cleanup();
    render(<Row c={client()} targetId={null} />);
    expect(main().getAttribute('aria-checked')).toBe('false');
  });

  it('starts off where only the destination may take a tab, until the person turns it on', async () => {
    render(<Row c={client('cannot', 'can')} targetId="P" />);
    await screen.findByText('Only Sprint gets a tab: you can’t change Retro’s tabs.');
    expect(main().getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByRole('switch', { name: 'Both ways' })).toBeNull();
    fireEvent.click(main());
    await waitFor(() => expect(main().getAttribute('aria-checked')).toBe('true'));
  });

  it('reads the source alone for a new destination, off for a source the person may not change', async () => {
    const c = { ...client(), linkedTabsSource: vi.fn().mockResolvedValue({ source: 'cannot' }) };
    render(<Row c={c} targetId={null} />);
    await screen.findByText('Only Sprint gets a tab: you can’t change Retro’s tabs.');
    expect(main().getAttribute('aria-checked')).toBe('false');
    expect(c.linkedTabsSource).toHaveBeenCalledWith('S', { signal: expect.any(AbortSignal) });
  });

  it('shows a tick for files already connected', async () => {
    render(<Row c={client('connected', 'connected')} targetId="P" />);
    expect(await screen.findByRole('status')).toBeTruthy();
    expect(screen.getByText('Connected as tabs')).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('is not shown for the source itself, and reads nothing', () => {
    const c = client();
    render(<Row c={c} targetId="S" />);
    expect(screen.queryByRole('switch')).toBeNull();
    expect(c.linkedTabs).not.toHaveBeenCalled();
  });
});

describe('useLinkTabs', () => {
  it('aborts the read of a destination no longer picked, and offers on a failed read', async () => {
    const c = client();
    c.linkedTabs.mockImplementation((_s: string, t: string, o: { signal: AbortSignal }) =>
      t === 'A'
        ? new Promise((_, no) => o.signal.addEventListener('abort', () => no(new Error('x'))))
        : Promise.reject(new Error('down')),
    );
    const { result, rerender } = renderHook(
      ({ t }) => useLinkTabs({ sourceId: 'S', targetId: t, client: c }),
      { initialProps: { t: 'A' } },
    );
    expect(result.current.state.kind).toBe('loading');
    rerender({ t: 'B' });
    await waitFor(() => expect(result.current.state.kind).toBe('failed'));
    expect(result.current.view).toBe('offer');
    expect((c.linkedTabs.mock.calls[0]![2] as { signal: AbortSignal }).signal.aborted).toBe(true);
  });

  it('keeps a new destination offered when the source alone cannot be read', async () => {
    const c = { ...client(), linkedTabsSource: vi.fn().mockRejectedValue(new Error('down')) };
    const { result } = renderHook(() => useLinkTabs({ sourceId: 'S', targetId: null, client: c }));
    await waitFor(() => expect(c.linkedTabsSource).toHaveBeenCalled());
    expect(result.current.state.kind).toBe('new');
    expect(result.current.asks).toBe(true);
  });

  it('links one way with Both ways off, both ways where the picker offers no choice', async () => {
    const c = client();
    c.linkTabs.mockResolvedValue({ source: 'made', target: 'skipped' });
    const { result } = renderHook(() => useLinkTabs({ sourceId: 'S', targetId: null, client: c }));
    act(() => result.current.setBoth(false));
    await act(() => result.current.finish('P', { source: 'a', target: 'b' }));
    expect(c.linkTabs).toHaveBeenLastCalledWith('S', 'P', { oneWay: true });
    const fixed = renderHook(() =>
      useLinkTabs({ sourceId: 'S', targetId: null, client: c, offerBoth: false }),
    );
    act(() => fixed.result.current.setBoth(false));
    expect(fixed.result.current.both).toBe(true);
    expect(fixed.result.current.bothShown).toBe(false);
    await act(() => fixed.result.current.finish('P', { source: 'a', target: 'b' }));
    expect(c.linkTabs).toHaveBeenLastCalledWith('S', 'P');
  });

  it('says so when the link fails, and counts one tab as Connected', async () => {
    const c = client();
    c.linkTabs.mockResolvedValueOnce({ source: 'made', target: 'skipped' });
    c.linkTabs.mockRejectedValueOnce(new Error('down'));
    c.linkTabs.mockResolvedValueOnce({ source: 'connected', target: 'connected' });
    const { result } = renderHook(() => useLinkTabs({ sourceId: 'S', targetId: null, client: c }));
    expect(await result.current.finish('P', { source: 'a', target: 'b' })).toEqual({
      source: 'made',
      target: 'skipped',
    });
    expect(track).toHaveBeenLastCalledWith('Tab', 'Added', 'Connected');
    expect(await result.current.finish('P', { source: 'a', target: 'b' })).toBeNull();
    expect(toast.warning).toHaveBeenCalledWith(
      'Sent. The two files could not be connected as tabs just now.',
    );
    // Both already there: nothing made, nothing counted.
    track.mockClear();
    await result.current.finish('P', { source: 'a', target: 'b' });
    expect(track).not.toHaveBeenCalled();
  });

  it('links nothing when switched off or for the source, and says nothing when both hold', async () => {
    const c = client();
    c.linkTabs.mockResolvedValueOnce({ source: 'made', target: 'connected' });
    const { result } = renderHook(() => useLinkTabs({ sourceId: 'S', targetId: null, client: c }));
    expect(await result.current.finish('S', { source: 'a', target: 'b' })).toBeNull();
    expect(await result.current.finish('P', { source: 'a', target: 'b' })).toEqual({
      source: 'made',
      target: 'connected',
    });
    act(() => result.current.setOn(false));
    expect(await result.current.finish('P', { source: 'a', target: 'b' })).toBeNull();
    expect(c.linkTabs).toHaveBeenCalledTimes(1);
    expect(toast.info).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });
});
