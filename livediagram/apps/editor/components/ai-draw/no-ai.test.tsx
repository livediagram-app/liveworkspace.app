// @vitest-environment jsdom

// No AI in livediagram (docs/specs/024-agents/ai-drawing.md "No AI"; liveworkspace/docs/specs/003-accounts/ai-keys.md
// "No AI"): with the account's No AI on, Draw with AI leaves Tools, the selection's Edit with AI and the start's foot,
// and the photo reader reads on this device only, asking no key and charging nothing; turned off, all come back.
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';

const door = vi.hoisted(() => ({
  published: [] as { key: string; items: readonly { id: string }[] }[],
}));
vi.mock('@liveworkspace/workbench/components/chrome/tools-door', () => ({
  usePublishToolsItems: (key: string, items: readonly { id: string }[]) =>
    void door.published.push({ key, items }),
  requestToolsView: () => {},
}));
vi.mock('@/lib/api/ai', () => ({ apiAiReadNotes: vi.fn() }));
vi.mock('@/lib/reading/browser-reader', () => ({ readCropsInBrowser: vi.fn() }));
vi.mock('@liveworkspace/subscription-ui/flag', () => ({ proOn: () => true }));
vi.mock('@liveworkspace/subscription', () => ({ itemPayer: () => ({ kind: 'account' }) }));
vi.mock('@/lib/reading/read-credits', () => ({ readOwner: () => ({ owner: 'user_ada' }) }));

import { useAiDrawOffered, useAiDrawTool } from './useAiDrawTool';
import { selectReader } from '@/lib/reading/select';
import { readCharged } from '@/lib/reading/read-charged';

afterEach(() => {
  cleanup();
  door.published.length = 0;
  act(() => setAiOff(false));
});

const lastItems = () => door.published.filter((p) => p.key === 'ai-draw').at(-1)!.items;

function Bars() {
  return <p>{useAiDrawOffered() ? 'Edit with AI' : 'No AI here'}</p>;
}

describe('Draw with AI with No AI on and off', () => {
  it('leaves Tools and the selection’s bars while AI is off, and comes back with AI', async () => {
    renderHook(() => useAiDrawTool({ offered: true, signedIn: true, sync: null }));
    render(<Bars />);
    expect(lastItems().map((i) => i.id)).toEqual(['ai-draw']);
    expect(await screen.findByText('Edit with AI')).toBeTruthy();
    act(() => setAiOff(true));
    expect(lastItems()).toEqual([]);
    expect(await screen.findByText('No AI here')).toBeTruthy();
    act(() => setAiOff(false));
    expect(lastItems().map((i) => i.id)).toEqual(['ai-draw']);
    expect(await screen.findByText('Edit with AI')).toBeTruthy();
  });
});

describe('the photo reader with No AI on and off', () => {
  it('reads on this device only, never on the server or a key, and charges nothing', () => {
    expect(selectReader({ aiEnabled: true, ownerId: 'o', keyed: true }).kind).toBe('server');
    expect(readCharged(true, true)).toBe(true);
    act(() => setAiOff(true));
    expect(selectReader({ aiEnabled: true, ownerId: 'o' }).kind).toBe('browser');
    expect(selectReader({ aiEnabled: false, ownerId: 'o', keyed: true }).kind).toBe('browser');
    expect(readCharged(true, true)).toBe(false);
    act(() => setAiOff(false));
    expect(selectReader({ aiEnabled: true, ownerId: 'o' }).kind).toBe('server');
  });
});
