// @vitest-environment jsdom

// Settings > Appearance > Button Labels (docs/specs/007-editor/editor-app.md "Named on a wide
// desktop"): the footer bar names Tools beside its icon unless it is off. Settings is an icon alone either way
// (Work Tracker 1674), its name on the button and in its hover card.

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DockNamesProvider } from '@liveworkspace/workbench/hooks/ui/useDockNames';
import { TabBar } from './TabBar';
import { tabBarProps as props } from './TabBar.test-props';

afterEach(cleanup);

const toolsText = () => screen.getByRole('button', { name: 'Tools' }).textContent;
const settingsText = () => screen.getByRole('button', { name: 'Application settings' }).textContent;

describe('TabBar Button Labels', () => {
  it('names the footer buttons by default', () => {
    render(<TabBar {...props({ onOpenSearch: () => {}, onOpenSettings: () => {} })} />);
    expect(toolsText()).toBe('Tools');
    expect(settingsText()).toBe('');
  });

  it('shows the footer buttons as icons alone with Button Labels off', () => {
    render(
      <DockNamesProvider value={false}>
        <TabBar {...props({ onOpenSearch: () => {}, onOpenSettings: () => {} })} />
      </DockNamesProvider>,
    );
    expect(toolsText()).toBe('');
    expect(settingsText()).toBe('');
  });

  it('keeps History out of the bar, as a row in Tools', () => {
    render(<TabBar {...props({ onOpenSearch: () => {}, onOpenHistory: () => {} })} />);
    expect(screen.queryByRole('button', { name: 'History' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Tools' }).textContent).toBe('Tools');
  });
});
