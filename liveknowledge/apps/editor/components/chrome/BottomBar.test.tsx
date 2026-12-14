// @vitest-environment jsdom

// The editor's bottom bar (docs/specs/007-editor/editor-app.md "Named on a wide desktop";
// docs/specs/013-workspace/blueprints/workbench-embeds.md WB34, WB15): Tools, named unless Button Labels is
// off, and Settings, an icon alone either way (Work Tracker 1674); no pages, which are the page tree's; in a workbench, its Open link and no Appearance control.
import { cleanup, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { renderInEditor } from '@/components/ask/test-chrome';
import { afterEach, describe, expect, it } from 'vitest';
import { DockNamesProvider } from '@liveworkspace/workbench/hooks/ui/useDockNames';
import { BottomBar } from './BottomBar';

afterEach(cleanup);

// The bar reads the editor's store for its view tabs (KnowledgeViewTabs).
const render = (ui: ReactElement) => renderInEditor(ui);

const toolsText = () => screen.getByRole('button', { name: 'Tools' }).textContent;
const settingsText = () => screen.getByRole('button', { name: 'Application settings' }).textContent;
const appearance = () => screen.queryAllByRole('button', { name: /appearance|theme|dark|light/i });

describe('BottomBar', () => {
  it('names the footer buttons by default', () => {
    render(<BottomBar onOpenSearch={() => {}} onOpenSettings={() => {}} />);
    expect(toolsText()).toBe('Tools');
    expect(settingsText()).toBe('');
    expect(screen.getByRole('region', { name: 'Bottom bar' })).toBeTruthy();
  });

  it('shows the footer buttons as icons alone with Button Labels off', () => {
    render(
      <DockNamesProvider value={false}>
        <BottomBar onOpenSearch={() => {}} onOpenSettings={() => {}} />
      </DockNamesProvider>,
    );
    expect(toolsText()).toBe('');
    expect(settingsText()).toBe('');
  });

  it('keeps History out of the bar, as a row in Tools', () => {
    render(<BottomBar onOpenSearch={() => {}} onOpenHistory={() => {}} />);
    expect(screen.queryByRole('button', { name: 'History' })).toBeNull();
  });

  it('lists no page and offers no way to add one: the pages are the page tree', () => {
    render(<BottomBar onOpenSearch={() => {}} />);
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('button', { name: /add|new/i })).toBeNull();
  });

  it('ends with the workbench link, labelled, and offers no Appearance control there', () => {
    render(
      <BottomBar
        onOpenSearch={() => {}}
        workbenchLink={(labelled) => <a href="/document/d">{labelled ? 'Open' : ''}</a>}
      />,
    );
    const link = screen.getByRole('link', { name: 'Open' });
    expect(link.textContent).toBe('Open');
    const tools = screen.getByRole('button', { name: 'Tools' });
    expect(tools.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(appearance()).toHaveLength(0);
  });

  it('keeps the Appearance control in the app', () => {
    render(<BottomBar />);
    expect(screen.queryByRole('link', { name: 'Open' })).toBeNull();
    expect(appearance().length).toBeGreaterThan(0);
  });
});
