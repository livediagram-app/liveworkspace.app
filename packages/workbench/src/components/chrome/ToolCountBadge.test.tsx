// @vitest-environment jsdom
// A tool's count on its icon (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Marks on an icon"; blueprint
// FM4a; Work Tracker 1675): one shared badge, nothing at 0, "99+" past 99, "<cap>+" at a read's cap, the amber tone,
// its spoken label read with the icon, and any other mark only while no count shows.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ChromeToolsMenu,
  TOOL_COUNT_MAX,
  ToolCountBadge,
  toolCountLabel,
  toolCountText,
  type ChromeToolsItem,
  type ToolCount,
} from './ChromeToolsMenu';

afterEach(cleanup);

const rules = (value: number, over: Partial<ToolCount> = {}): ToolCount => ({
  value,
  one: 'rule',
  many: 'rules',
  ...over,
});

describe('toolCountText and toolCountLabel', () => {
  it('shows nothing at 0 or below', () => {
    expect(toolCountText({ value: 0 })).toBeNull();
    expect(toolCountText({ value: -2 })).toBeNull();
    expect(toolCountText({ value: Number.NaN })).toBeNull();
    expect(toolCountLabel(rules(0))).toBe('');
  });

  it('names one and many', () => {
    expect(toolCountLabel(rules(1))).toBe('1 rule');
    expect(toolCountLabel(rules(12))).toBe('12 rules');
  });

  it('reads 99+ past 99', () => {
    expect(toolCountText({ value: TOOL_COUNT_MAX })).toBe('99');
    expect(toolCountText({ value: TOOL_COUNT_MAX + 1 })).toBe('99+');
    expect(toolCountLabel(rules(250))).toBe('99+ rules');
  });

  it('reads <cap>+ at a read’s cap, as there may be more', () => {
    const meetings = { one: 'meeting', many: 'meetings', cap: 20 };
    expect(toolCountLabel({ value: 19, ...meetings })).toBe('19 meetings');
    expect(toolCountLabel({ value: 20, ...meetings })).toBe('20+ meetings');
    // A cap past 99 gives way to 99+.
    expect(toolCountText({ value: 150, cap: 200 })).toBe('99+');
  });
});

describe('ToolCountBadge', () => {
  it('draws nothing at 0', () => {
    const { container } = render(<ToolCountBadge count={rules(0)} />);
    expect(container.innerHTML).toBe('');
  });

  it('is a brand pill with its spoken label', () => {
    render(<ToolCountBadge count={rules(12)} id="c" />);
    const badge = screen.getByRole('img', { name: '12 rules' });
    expect(badge.id).toBe('c');
    expect(badge.textContent).toBe('12');
    expect(badge.innerHTML).toContain('bg-brand-700');
  });

  it('turns amber for a fault, dark text on it', () => {
    render(<ToolCountBadge count={rules(3, { tone: 'amber' })} />);
    const badge = screen.getByRole('img', { name: '3 rules' });
    expect(badge.innerHTML).toContain('bg-amber-500');
    expect(badge.innerHTML).toContain('text-amber-950');
    expect(badge.innerHTML).not.toContain('bg-brand-700');
  });
});

describe('a count on a tool’s icon', () => {
  const tool = (over: Partial<ChromeToolsItem>): ChromeToolsItem => ({
    id: 'automations',
    group: 'automate',
    label: 'Automations…',
    description: 'Rules that act on it for you.',
    icon: <svg />,
    onSelect: () => undefined,
    ...over,
  });
  const open = (items: ChromeToolsItem[]) => {
    render(<ChromeToolsMenu app="livediagram" items={items} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
  };
  const icon = (name: string) => screen.getByRole('button', { name });

  it('sits on the icon’s corner, read with its line', () => {
    open([tool({ count: rules(12) })]);
    const button = icon('Automations…');
    const badge = button.querySelector('[data-tools-count]')!;
    expect(badge.closest('[data-tools-aside]')).toBeTruthy();
    expect(button.getAttribute('aria-describedby')!.split(' ')).toContain(badge.id);
    expect(button.getAttribute('aria-describedby')!.split(' ')).toHaveLength(2);
  });

  it('draws no badge, corner or description at 0', () => {
    open([tool({ count: rules(0) })]);
    const button = icon('Automations…');
    expect(button.querySelector('[data-tools-aside]')).toBeNull();
    expect(button.getAttribute('aria-describedby')!.split(' ')).toHaveLength(1);
  });

  it('wears another mark only while no count shows', () => {
    const mark = <span data-mark="" />;
    open([
      tool({ count: rules(2), aside: mark }),
      tool({ id: 'calendar', label: 'Calendar', count: rules(0), aside: mark }),
    ]);
    expect(icon('Automations…').querySelector('[data-mark]')).toBeNull();
    expect(icon('Calendar').querySelector('[data-mark]')).toBeTruthy();
  });
});
