// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withAccountHost } from '../../test/account-host';
import { TokenList } from './TokenList';

// The token rows Settings › API Tokens and the OAuth pages at the token cap share
// (liveworkspace/docs/specs/003-accounts/accounts.md "API tokens"): cards in Settings, one bordered list when
// `compact`, and Revoke asking first in both.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = 86_400_000;
const USED = {
  id: 'used',
  name: 'Claude Code',
  readOnly: true,
  createdAt: 1_790_000_000_000,
  lastUsedAt: 1_790_000_000_000 + 3 * DAY,
  expiresAt: 1_800_000_000_000,
};
const NEVER = { ...USED, id: 'never', name: 'Cursor', readOnly: false, lastUsedAt: null };

let deleteStatus = 200;
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  deleteStatus = 200;
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      deleteStatus === 200
        ? Response.json({ id: 'used' })
        : Response.json({ error: 'not_found' }, { status: deleteStatus }),
    ),
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const draw = async (compact: boolean, onRevoked = vi.fn()) => {
  await act(async () =>
    root.render(
      withAccountHost(<TokenList tokens={[USED, NEVER]} compact={compact} onRevoked={onRevoked} />),
    ),
  );
  return onRevoked;
};
const press = async (name: string) => {
  const b = [...container.querySelectorAll('button')].find((x) => x.textContent === name)!;
  await act(async () => b.click());
};

// The 14-day flag (accounts.md "API tokens", Work Tracker 2034), with the clock pinned: a token used three days ago,
// one used twenty days ago, one never used and made ten days ago, and one never used and made thirty days ago.
describe('TokenList flags a token not used in 14 days', () => {
  const NOW = 1_800_000_000_000;
  const tokens = [
    { ...USED, id: 'fresh', name: 'Fresh', createdAt: NOW - 40 * DAY, lastUsedAt: NOW - 3 * DAY },
    { ...USED, id: 'stale', name: 'Stale', createdAt: NOW - 40 * DAY, lastUsedAt: NOW - 20 * DAY },
    { ...NEVER, id: 'new', name: 'New', createdAt: NOW - 10 * DAY },
    { ...NEVER, id: 'old', name: 'Old', createdAt: NOW - 30 * DAY },
  ];
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  const drawAll = async (compact: boolean, onRevoked = vi.fn()) => {
    await act(async () =>
      root.render(
        withAccountHost(<TokenList tokens={tokens} compact={compact} onRevoked={onRevoked} />),
      ),
    );
    return [...container.querySelectorAll('li')];
  };

  it('marks the stale and the old never-used card with a clock, a tint and words', async () => {
    const [fresh, stale, fresh2, old] = await drawAll(false);
    for (const row of [fresh!, fresh2!]) {
      expect(row.querySelector('[data-token-idle]')).toBeNull();
      expect(row.querySelector('section')!.className).not.toContain('from-amber-50');
      expect(row.textContent).not.toContain('Worth a check');
    }
    expect(stale!.querySelector('[data-token-idle]')!.getAttribute('aria-hidden')).toBe('true');
    expect(stale!.querySelector('section')!.className).toContain('from-amber-50');
    expect(stale!.textContent).toContain(
      'Not used for 20 days. Worth a check: if nothing needs it now, revoke it.',
    );
    expect(old!.querySelector('[data-token-idle]')).toBeTruthy();
    expect(old!.textContent).toContain('Not used in the 30 days since it was made.');
    // The clock comes before the name.
    const name = stale!.querySelector('bdi')!;
    expect(name.previousElementSibling).toBe(stale!.querySelector('[data-token-idle]'));
  });

  it('marks the compact row too, in shorter words', async () => {
    const [fresh, stale] = await drawAll(true);
    expect(fresh!.className).not.toContain('from-amber-50');
    expect(stale!.className).toContain('from-amber-50');
    expect(stale!.textContent).toContain('Not used for 20 days: worth a check.');
  });

  it('keeps Revoke in a flagged row, and it still asks first', async () => {
    const onRevoked = vi.fn();
    const rows = await drawAll(false, onRevoked);
    const stale = rows[1]!;
    const button = (label: string) =>
      [...stale.querySelectorAll('button')].find((b) => b.textContent === label);
    await act(async () => button('Revoke')!.click());
    expect(fetch).not.toHaveBeenCalled();
    expect(button('Revoke now')).toBeTruthy();
    await act(async () => button('Revoke now')!.click());
    expect(fetch).toHaveBeenCalledWith(
      '/api/account/tokens/stale',
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(onRevoked).toHaveBeenCalledWith(tokens[1]);
  });

  it('drops the flag once the token is used again', async () => {
    await drawAll(false);
    expect(container.querySelectorAll('[data-token-idle]')).toHaveLength(2);
    act(() => root.unmount());
    root = createRoot(container);
    tokens[1] = { ...tokens[1]!, lastUsedAt: NOW - 60_000 };
    await drawAll(false);
    expect(container.querySelectorAll('[data-token-idle]')).toHaveLength(1);
    expect(container.textContent).not.toContain('Not used for 20 days');
  });
});

describe('TokenList', () => {
  it('draws Settings’ cards with the made, used and expiry dates', async () => {
    await draw(false);
    const list = container.querySelector('ul')!;
    expect(list.className).toContain('space-y-3');
    const rows = [...list.querySelectorAll('li')];
    expect(rows).toHaveLength(2);
    expect(rows[0]!.querySelector('section')).toBeTruthy();
    expect(rows[0]!.textContent).toContain('Read only');
    expect(rows[0]!.textContent).toMatch(/Made .+ · Last used .+ · Expires /);
    expect(rows[1]!.textContent).toContain('Not used yet');
  });

  it('draws one bordered, scrolling list when compact, with when each was last used', async () => {
    await draw(true);
    const list = container.querySelector('ul')!;
    expect(list.className).toContain('max-h-72');
    expect(list.className).toContain('overflow-y-auto');
    const rows = [...list.querySelectorAll('li')];
    expect(rows[0]!.querySelector('section')).toBeNull();
    expect(rows[0]!.textContent).toMatch(/Last used \S+/);
    expect(rows[0]!.textContent).not.toContain('Made');
    expect(rows[0]!.textContent).not.toContain('Expires');
    expect(rows[1]!.textContent).toMatch(/Not used yet · Made /);
  });

  it('revokes after Revoke now, and hands back the token revoked', async () => {
    const onRevoked = await draw(true);
    await press('Revoke');
    await press('Revoke now');
    expect(fetch).toHaveBeenCalledWith(
      '/api/account/tokens/used',
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(onRevoked).toHaveBeenCalledWith(USED);
  });

  it('says why a revoke was refused, in the row', async () => {
    deleteStatus = 404;
    const onRevoked = await draw(true);
    await press('Revoke');
    await press('Revoke now');
    expect(onRevoked).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')!.textContent).toContain(
      'That’s no longer there',
    );
  });
});
