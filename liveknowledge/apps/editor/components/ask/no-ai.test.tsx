// @vitest-environment jsdom

// No AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI"; docs/specs/030-knowledgebase/search-and-ask.md
// "No AI"): every AI way in is hidden while the person has No AI on, and back the moment it is off again.
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/hooks/persistence/useIsOfflineDocument', () => ({
  useIsOfflineDocument: () => false,
}));
vi.mock('@/components/ask/SyncKnowledgebaseButton', () => ({
  SyncKnowledgebaseButton: () => <button type="button">Sync Knowledgebase</button>,
}));

import { KnowledgeViewTabs } from '@/components/chrome/KnowledgeViewTabs';
import { HomeHero } from '@/components/home/HomeHero';
import { useSetupOffered } from '@/components/setup/useSetupOffered';
import { useDescribeStructureOffered } from '@/components/describe-structure/useDescribeStructureOffered';
import { knowledgeViewsShown } from '@/lib/knowledge-ask/knowledge-view';
import { KnowledgeViewHost } from './KnowledgeViewHost';
import { chromeValue, page, renderInEditor } from './test-chrome';

afterEach(() => {
  act(() => setAiOff(false));
  cleanup();
  window.history.replaceState(null, '', '/document/d1');
  vi.clearAllMocks();
});

const turn = (off: boolean) => act(() => setAiOff(off));

describe('No AI in a knowledgebase', () => {
  it('lists no Ask view while off', () => {
    const views = (ai: boolean) => knowledgeViewsShown(true, 'pages', ai).map((v) => v.view);
    expect(views(true)).toContain('ask');
    expect(views(false)).toEqual(['pages', 'insights', 'connect']);
  });

  it('hides the Ask tab while off, and it is back when AI is on again', async () => {
    renderInEditor(<KnowledgeViewTabs />);
    expect(await screen.findByRole('link', { name: 'Ask' })).toBeTruthy();
    turn(true);
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Ask' })).toBeNull());
    // The other views stay.
    expect(screen.getByRole('link', { name: 'Pages' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Insights' })).toBeTruthy();
    turn(false);
    expect(await screen.findByRole('link', { name: 'Ask' })).toBeTruthy();
  });

  it('leaves Ask for Pages when Ask was open as AI is turned off', async () => {
    window.history.replaceState(null, '', '/document/d1?view=ask');
    turn(true);
    renderInEditor(<KnowledgeViewHost />);
    await waitFor(() => expect(window.location.search).toBe(''));
    expect(screen.queryByRole('region', { name: 'Ask' })).toBeNull();
  });

  it('offers neither Describe to Set Up nor Describe Structure while off, and both again when on', async () => {
    function Offers() {
      const setup = useSetupOffered();
      const structure = useDescribeStructureOffered();
      return <p>{`setup:${String(setup)} structure:${String(structure)}`}</p>;
    }
    const blank = page('p1', 'Release Process');
    renderInEditor(
      <Offers />,
      chromeValue('edit', {
        loadedTabIds: new Set<string>(),
        pageTab: blank,
        pageEditing: { editing: false, mayEdit: true },
      }),
    );
    expect(await screen.findByText('setup:add structure:read')).toBeTruthy();
    turn(true);
    expect(await screen.findByText('setup:null structure:null')).toBeTruthy();
    turn(false);
    expect(await screen.findByText('setup:add structure:read')).toBeTruthy();
  });

  it("takes Home's Ask, its scope and Ask Again away while off, leaving search; all back when on", async () => {
    render(
      <HomeHero
        firstName="Ada"
        knowledgebases={[{ id: 'd1', name: 'Handbook' } as never]}
        ready
        scope="d1"
        onScope={() => {}}
        words="when do we ship"
        onWords={() => {}}
        search={{ status: 'idle', groups: [], total: 0 } as never}
        examples={[{ question: 'Who reviews hotfixes?', documentId: 'd1' }]}
        onAsk={() => {}}
      />,
    );
    expect(await screen.findByRole('button', { name: 'Ask' })).toBeTruthy();
    expect(screen.getByText('Ask Again')).toBeTruthy();
    turn(true);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Ask' })).toBeNull());
    expect(screen.queryByText('Ask Again')).toBeNull();
    expect(screen.queryByText('Ask goes to')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Search' })).toBeTruthy();
    turn(false);
    expect(await screen.findByRole('button', { name: 'Ask' })).toBeTruthy();
    expect(screen.getByText('Ask Again')).toBeTruthy();
  });
});
