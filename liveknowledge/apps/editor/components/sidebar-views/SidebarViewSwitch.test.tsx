// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import type { SidebarView } from '@/lib/knowledge/sidebar-view-store';
import { SidebarViewSwitch } from './SidebarViewSwitch';

// docs/specs/030-knowledgebase/sidebar-views.md "The switch": a tab list of Pages and Recent (no For You, Work Tracker
// 1893), one Tab stop, arrows and Home and End move and show.
function Harness({ onChange }: { onChange: (v: SidebarView) => void }) {
  const [view, setView] = useState<SidebarView>('pages');
  return (
    <SidebarViewSwitch
      views={['pages', 'recent']}
      view={view}
      onChange={(v) => {
        onChange(v);
        setView(v);
      }}
      scope="t"
    />
  );
}

describe('SidebarViewSwitch', () => {
  it('is one Tab stop that the arrows, Home and End move through', () => {
    const onChange = vi.fn<(v: SidebarView) => void>();
    render(<Harness onChange={onChange} />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['Pages', 'Recent']);
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1]);
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Recent');
    expect(document.activeElement).toBe(tabs[1]);
    fireEvent.keyDown(tabs[1]!, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Pages');
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowLeft' });
    fireEvent.keyDown(tabs[1]!, { key: 'Home' });
    fireEvent.keyDown(tabs[0]!, { key: 'End' });
    // Any other key moves nothing.
    fireEvent.keyDown(tabs[1]!, { key: 'a' });
    expect(onChange.mock.calls.map(([v]) => v)).toEqual([
      'recent',
      'pages',
      'recent',
      'pages',
      'recent',
    ]);
  });

  it('shares the track equally and ties each tab to its panel', () => {
    render(<Harness onChange={() => {}} />);
    expect(screen.queryByRole('tab', { name: /For You/ })).toBeNull();
    const list = screen.getByRole('tablist', { name: 'Sidebar view' });
    expect(list.style.gridTemplateColumns).toBe('repeat(2, minmax(0px, 1fr))');
    expect(screen.getAllByRole('tab')[0]!.getAttribute('aria-controls')).toBe(
      'sidebar-panel-t-pages',
    );
  });
});
