// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SearchAskDoor, SearchAskOutcome } from './find';
import { SearchAskBody, SearchAskLead, SearchAskRow, SearchAskToggle } from './SearchAskParts';
import { useSearchAsk, type SearchAsk } from './use-search-ask';

function Panel({ ask }: { ask: SearchAsk }) {
  return (
    <div>
      <SearchAskLead ask={ask} icon={<span data-testid="glyph" />} />
      <input
        {...ask.field({
          label: 'Search',
          placeholder: 'Search…',
          controls: 'r',
          expanded: false,
          activeDescendant: undefined,
        })}
      />
      <SearchAskToggle ask={ask} />
      <div role="listbox" aria-label="Results">
        <SearchAskRow ask={ask} />
      </div>
      <SearchAskBody ask={ask} dense />
    </div>
  );
}

const pending = () => {
  let settle!: (o: SearchAskOutcome) => void;
  let delta!: (t: string) => void;
  const door: SearchAskDoor = {
    unavailable: null,
    ask: (_q, { onDelta }) => {
      delta = onDelta;
      return new Promise((r) => (settle = r));
    },
  };
  return { door, settle: (o: SearchAskOutcome) => settle(o), delta: (t: string) => delta(t) };
};

describe('the Ask AI mode as a panel draws it', () => {
  it('the row asks; the answer streams, then shows its chips, its finds and Open in Ask', async () => {
    const { door, settle, delta } = pending();
    const open = vi.fn();
    const openInAsk = vi.fn();
    const { result, rerender } = renderHook(() => useSearchAsk({ ...door, openInAsk }, 'plan', 0));
    const { rerender: draw } = render(<Panel ask={result.current} />);
    const row = screen.getByRole('option', { name: /Ask AI: “plan”/ });
    expect(row.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('glyph')).toBeTruthy();
    act(() => void fireEvent.click(row));
    rerender();
    draw(<Panel ask={result.current} />);
    expect(screen.getByRole('textbox', { name: 'Ask AI' })).toBeTruthy();
    expect(await screen.findByText('Looking…')).toBeTruthy();
    act(() => delta('Found it'));
    rerender();
    draw(<Panel ask={result.current} />);
    expect(await screen.findByText('Found it')).toBeTruthy();
    await act(async () =>
      settle({
        type: 'done',
        text: 'The plan [1].',
        found: [
          {
            key: 'item:p',
            label: 'Launch Plan',
            kind: 'Plan',
            hint: 'in liveplanner',
            number: 1,
            open,
          },
        ],
        by: 'Built-In AI',
      }),
    );
    rerender();
    draw(<Panel ask={result.current} />);
    const finds = await screen.findByRole('listbox', { name: 'Found' });
    expect(finds.textContent).toContain('Launch Plan');
    expect(finds.textContent).toContain('Plan, in liveplanner');
    expect(screen.getByText('Built-In AI')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Source 1: Launch Plan' }));
    expect(open).toHaveBeenCalledTimes(1);
    fireEvent.mouseEnter(screen.getByRole('option', { name: /Open in Ask/ }));
    fireEvent.click(screen.getByRole('option', { name: /Open in Ask/ }));
    expect(openInAsk).toHaveBeenCalled();
    fireEvent.mouseEnter(screen.getByRole('option', { name: /Launch Plan/ }));
    fireEvent.click(screen.getByRole('option', { name: /Launch Plan/ }));
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('says why no AI answers, on the row and in Ask AI, and a failure as an alert', async () => {
    const { result } = renderHook(() =>
      useSearchAsk({ unavailable: 'Sign in to ask AI.', ask: vi.fn() }, 'plan', 1),
    );
    const { rerender: draw } = render(<Panel ask={result.current} />);
    const row = screen.getByRole('option', { name: /Sign in to ask AI/ });
    expect(row.getAttribute('aria-disabled')).toBe('true');
    fireEvent.mouseEnter(row);
    act(() => result.current.toggle());
    draw(<Panel ask={result.current} />);
    expect((await screen.findByRole('status')).textContent).toBe('Sign in to ask AI.');
    expect(screen.getByRole('button', { name: 'Ask AI' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('shows a failure, and what to press before a question', async () => {
    const { door, settle } = pending();
    const { result, rerender } = renderHook(({ q }) => useSearchAsk(door, q, 1), {
      initialProps: { q: '' },
    });
    const { rerender: draw } = render(<Panel ask={result.current} />);
    expect(screen.queryByRole('option')).toBeNull();
    act(() => result.current.toggle());
    draw(<Panel ask={result.current} />);
    expect(
      await screen.findByText('Type what you are looking for, then press Enter.'),
    ).toBeTruthy();
    rerender({ q: 'plan' });
    draw(<Panel ask={result.current} />);
    expect(screen.getByText('Press Enter to ask AI to find “plan”.')).toBeTruthy();
    act(() => result.current.ask());
    await act(async () => settle({ type: 'error', kind: 'x', message: 'Used.' }));
    rerender({ q: 'plan' });
    draw(<Panel ask={result.current} />);
    expect((await screen.findByRole('alert')).textContent).toBe('Used.');
  });

  it('draws nothing of itself without a door', () => {
    const { result } = renderHook(() => useSearchAsk(null, 'plan', 1));
    render(<Panel ask={result.current} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('option')).toBeNull();
  });
});

describe('what a panel loads with itself', () => {
  const read = (file: string) => readFileSync(join(__dirname, file), 'utf8');
  const staticImports = (src: string) =>
    [...src.matchAll(/^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]!);
  it.each([
    ['SearchAskParts.tsx', './SearchAskAnswer'],
    ['index.ts', './SearchAskAnswer'],
    ['use-find-door.ts', '../ui/ask-client'],
    ['find.ts', '../ui/ask-client'],
    ['index.ts', '../ui/ask-client'],
  ])('%s loads %s on the first switch, not with the panel', (file, module) => {
    expect(staticImports(read(file))).not.toContain(module);
  });
});
