// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import type { SidebarView } from '@/lib/knowledge/sidebar-view-store';
import { SidebarViewSwitch } from './SidebarViewSwitch';

// docs/specs/030-knowledgebase/sidebar-views.md "The switch": a tab list, one Tab stop, arrows and Home and End
// move and show, For You carries the count.
function Harness({ onChange }: { onChange: (v: SidebarView) => void }) {
  const [view, setView] = useState<SidebarView>('pages');
  return (
    <SidebarViewSwitch
      views={['for-you', 'pages', 'recent']}
      view={view}
      onChange={(v) => {
        onChange(v);
        setView(v);
      }}
      count={3}
      scope="t"
    />
  );
}

describe('SidebarViewSwitch', () => {
  it('is one Tab stop that the arrows, Home and End move through', () => {
    const onChange = vi.fn<(v: SidebarView) => void>();
    render(<Harness onChange={onChange} />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Pages');
    fireEvent.keyDown(tabs[1]!, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Recent');
    expect(document.activeElement).toBe(tabs[2]);
    fireEvent.keyDown(tabs[2]!, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { selected: true }).textContent).toContain('For You');
    fireEvent.keyDown(tabs[0]!, { key: 'End' });
    fireEvent.keyDown(tabs[2]!, { key: 'Home' });
    expect(onChange.mock.calls.map(([v]) => v)).toEqual(['recent', 'for-you', 'recent', 'for-you']);
  });

  it('names For You with its count', () => {
    render(<Harness onChange={() => {}} />);
    expect(screen.getByRole('tab', { name: 'For You, 3 waiting' })).toBeTruthy();
    expect(screen.getAllByRole('tab')[1]!.getAttribute('aria-controls')).toBe(
      'sidebar-panel-t-pages',
    );
  });
});
