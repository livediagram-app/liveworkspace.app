import { describe, expect, it, vi } from 'vitest';
import { accountCategories, type CallSpaceChoice } from './account-model';

// The Account section's API Tokens (liveworkspace/docs/specs/010-site/site.md "Settings"): drawn in the panel where the host
// hands them in (every host with an account), and left out where it doesn't (a guest, a workbench).
const base = { all: {}, set: () => {} };
const tokensOf = (section: Parameters<typeof accountCategories>[0]) =>
  accountCategories(section).find((c) => c.id === 'tokens');

describe('accountCategories, API Tokens', () => {
  it('draws the host’s own tokens in the panel when it has them', () => {
    const render = () => null;
    const row = tokensOf({ ...base, renderTokens: render })?.rows[0];
    expect(row).toMatchObject({ kind: 'custom', key: 'apiTokens', label: 'API Tokens' });
    expect(row?.kind === 'custom' && row.render).toBe(render);
  });

  it('leaves the category out where the host hands none in', () => {
    expect(tokensOf(base)).toBeUndefined();
  });
});

// Its Your Data (liveworkspace/docs/specs/003-accounts/data-export.md "Settings"): the same, the last of the rail's
// Account, before the Developers' API Tokens.
const dataOf = (section: Parameters<typeof accountCategories>[0]) =>
  accountCategories(section).find((c) => c.id === 'data');

describe('accountCategories, Your Data', () => {
  it('draws the host’s own downloads in the panel when it has them, after Accessibility', () => {
    const render = () => null;
    const section = {
      ...base,
      renderTokens: render,
      renderDataExport: render,
    };
    const row = dataOf(section)?.rows[0];
    expect(row).toMatchObject({ kind: 'custom', key: 'dataExport', label: 'Your Data' });
    expect(row?.kind === 'custom' && row.render).toBe(render);
    const ids = accountCategories(section).map((c) => c.id);
    expect(ids).toEqual(['notifications', 'privacy', 'accessibility', 'data', 'tokens']);
  });

  it('leaves the category out where the host hands none in', () => {
    expect(dataOf(base)).toBeUndefined();
  });
});

// Settings › Calls (liveworkspace/docs/specs/004-index/item-calls.md "Your Calls Space"): Calls Open In, after
// Accessibility, where the host can list the person's Spaces; its choice read from and written to `all`.
describe('accountCategories, Calls', () => {
  it('draws Calls Open In over the `all` scope, after Accessibility', () => {
    const set = vi.fn();
    const renderCalls = vi.fn((_choice: CallSpaceChoice) => null);
    const section = {
      all: { callSpace: 'lh_room' },
      set,
      renderCalls,
      renderDataExport: () => null,
    };
    const categories = accountCategories(section);
    expect(categories.map((c) => c.id)).toEqual([
      'notifications',
      'privacy',
      'accessibility',
      'calls',
      'data',
    ]);
    const row = categories.find((c) => c.id === 'calls')?.rows[0];
    expect(row).toMatchObject({ kind: 'custom', key: 'callSpace', label: 'Calls Open In' });
    if (row?.kind === 'custom') void row.render();
    const choice = renderCalls.mock.calls[0]![0];
    expect(choice.value).toBe('lh_room');
    choice.onChange(null);
    expect(set).toHaveBeenCalledWith('callSpace', '');
    choice.onChange('lh_other');
    expect(set).toHaveBeenCalledWith('callSpace', 'lh_other');
  });

  it('reads and writes A New Meeting for Each Call on the same key (Work Tracker 1937)', () => {
    const set = vi.fn();
    const renderCalls = vi.fn((_choice: CallSpaceChoice) => null);
    const row = accountCategories({ all: { callSpace: '@meeting' }, set, renderCalls }).find(
      (c) => c.id === 'calls',
    )?.rows[0];
    if (row?.kind === 'custom') void row.render();
    const choice = renderCalls.mock.calls[0]![0];
    expect(choice.value).toBe('@meeting');
    choice.onChange('@meeting');
    expect(set).toHaveBeenCalledWith('callSpace', '@meeting');
  });

  // Work Tracker 2032: A New Meeting is the default; a stored A New Space ('') stays the person's choice.
  const callsValue = (all: Record<string, unknown>) => {
    const renderCalls = vi.fn((_choice: CallSpaceChoice) => null);
    const row = accountCategories({ all, set: () => {}, renderCalls }).find((c) => c.id === 'calls')
      ?.rows[0];
    if (row?.kind === 'custom') void row.render();
    return renderCalls.mock.calls[0]![0].value;
  };

  it('reads a new account, and one that never chose, as A New Meeting', () => {
    expect(callsValue({})).toBe('@meeting');
    expect(callsValue({ uiScale: 1.1 })).toBe('@meeting');
  });

  it('keeps A New Space for an account that chose it', () => {
    expect(callsValue({ callSpace: '' })).toBeNull();
  });

  it('reads any other value as the default, and lists no category without the host’s Spaces', () => {
    expect(callsValue({ callSpace: true })).toBe('@meeting');
    expect(accountCategories(base).map((c) => c.id)).not.toContain('calls');
  });
});

// Webhooks left Settings (liveworkspace/docs/specs/004-index/webhooks.md): they are set per document now.
describe('accountCategories, no Webhooks', () => {
  it('lists no Webhooks category, whatever the host hands in', () => {
    const render = () => null;
    const section = { ...base, renderTokens: render, renderDataExport: render };
    expect(accountCategories(section).map((c) => c.id)).not.toContain('webhooks');
  });
});
