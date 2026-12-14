// @vitest-environment jsdom
// No AI in livehuddle (docs/specs/013-workspace/ask-ai.md "No AI"; liveworkspace/docs/specs/003-accounts/ai-keys.md
// "No AI"): the Space's Ask AI row leaves the footer's Tools while the person has No AI on, and comes back without it.
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';

const door = vi.hoisted(() => ({ items: [] as readonly { id: string; label: string }[] }));
vi.mock('@liveworkspace/workbench/components/chrome/tools-door', () => ({
  usePublishToolsItems: (_key: string, items: readonly { id: string; label: string }[]) => {
    door.items = items;
  },
}));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useEditorContext: () => ({
    tabs: [],
    loadAllTabs: async () => [],
    setActiveId: () => {},
    setSelectedId: () => {},
  }),
}));

import { useAskAi } from './useAskAi';

function Tools() {
  useAskAi('space_1', 'user_1');
  return (
    <ul>
      {door.items.map((item) => (
        <li key={item.id}>{item.label}</li>
      ))}
    </ul>
  );
}

afterEach(() => act(() => setAiOff(false)));

describe('No AI in a Space', () => {
  it('hides Ask AI in Tools with No AI on, and brings it back with AI', async () => {
    const { rerender } = render(<Tools />);
    rerender(<Tools />);
    expect(await screen.findByText('Ask AI')).toBeTruthy();
    act(() => setAiOff(true));
    rerender(<Tools />);
    expect(screen.queryByText('Ask AI')).toBeNull();
    act(() => setAiOff(false));
    rerender(<Tools />);
    expect(await screen.findByText('Ask AI')).toBeTruthy();
  });
});
