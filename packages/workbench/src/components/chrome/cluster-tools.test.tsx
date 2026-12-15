// @vitest-environment jsdom
// The corner's buttons as tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons are
// tools"; blueprint FM14; Work Tracker 1845): each corner button is a Tools item, pinned by default, its pinned button
// the segment it drew, published only while offered and only rebuilt when what it draws changes.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CORNER_ORDER,
  ClusterToolButton,
  clusterToolItem,
  usePublishClusterTools,
  type ClusterTool,
} from './cluster-tools';
import { useToolsDoorItems } from './tools-door';
import { collaborateClusterTool } from '../canvas/CollaborateClusterButton';
import { contentsClusterTool } from '../canvas/ContentsClusterSegment';
import { defaultPinIds } from './pinned-tools-host';
import type { ChromeToolsItem } from './ChromeToolsMenu';

afterEach(cleanup);

const layers = (open = false, onToggle = vi.fn()): ClusterTool => ({
  id: 'layers',
  label: 'Layers',
  description: "Show this tab's layers.",
  icon: <svg />,
  cornerOrder: CORNER_ORDER.layers,
  open,
  onToggle,
  segment: {
    label: 'Open Layers',
    name: 'Layers',
    hoverTitle: 'Open Layers',
    hoverDescription: "Show this tab's layers.",
    dataTourId: 'layers',
  },
});

describe('clusterToolItem', () => {
  it('is a Canvas tool pinned by default, opening from the button it is handed', () => {
    const press = vi.fn();
    const item = clusterToolItem(layers(), press);
    expect(item).toMatchObject({
      id: 'layers',
      group: 'canvas',
      label: 'Layers',
      pinnedByDefault: true,
      cornerOrder: CORNER_ORDER.layers,
      active: false,
    });
    const button = document.createElement('button');
    item.onSelect(button);
    expect(press).toHaveBeenCalledWith('layers', button);
    item.onSelect(null);
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('keeps an explicit unpinned default and a group', () => {
    const item = clusterToolItem(
      { ...layers(), pinnedByDefault: false, group: 'collaborate' },
      () => {},
    );
    expect(item.pinnedByDefault).toBe(false);
    expect(item.group).toBe('collaborate');
  });
});

describe('ClusterToolButton', () => {
  it('draws the segment the corner drew: its name, tour anchor and pressed state', () => {
    const onToggle = vi.fn();
    const { rerender } = render(<ClusterToolButton tool={layers(false, onToggle)} />);
    const button = screen.getByRole('button', { name: 'Open Layers' });
    expect(button.getAttribute('data-tour-id')).toBe('layers');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledWith(button);
    rerender(<ClusterToolButton tool={layers(true, onToggle)} />);
    expect(screen.getByRole('button', { name: 'Open Layers' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
  });

  it('draws a tool’s own pinned button where it has one', () => {
    const own: ClusterTool = {
      ...layers(),
      pinnedButton: ({ onPress }) => (
        <button type="button" onClick={(e) => onPress(e.currentTarget)}>
          Own
        </button>
      ),
    };
    render(<ClusterToolButton tool={own} />);
    expect(screen.getByRole('button', { name: 'Own' })).toBeTruthy();
  });

  it('draws Collaborate with its open count, as its own button did', () => {
    const onToggle = vi.fn();
    render(
      <ClusterToolButton tool={collaborateClusterTool({ openCount: 3, open: false, onToggle })} />,
    );
    const button = screen.getByRole('button', { name: 'Open Collaborate (3 open)' });
    expect(button.textContent).toContain('3');
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledWith(button);
    const item = clusterToolItem(
      collaborateClusterTool({ openCount: 0, open: false, onToggle }),
      () => {},
    );
    expect(item.group).toBe('collaborate');
    expect(item.pinnedByDefault).toBe(true);
  });

  it('draws Contents, named, with its tour anchor', () => {
    const onToggle = vi.fn();
    render(<ClusterToolButton tool={contentsClusterTool({ open: false, onToggle })} />);
    const button = screen.getByRole('button', { name: 'Contents' });
    expect(button.getAttribute('data-tour-id')).toBe('contents');
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledWith(button);
  });
});

describe('usePublishClusterTools', () => {
  const seen: (readonly ChromeToolsItem[])[] = [];
  function Door() {
    const items = useToolsDoorItems();
    seen.push(items);
    return null;
  }
  function Corner({ tools }: { tools: (ClusterTool | null | false)[] }) {
    usePublishClusterTools('corner-tools', tools);
    return null;
  }

  it('publishes the tools offered, drops those not, and rebuilds only on a change', () => {
    seen.length = 0;
    const onToggle = vi.fn();
    const { rerender } = render(
      <>
        <Door />
        <Corner tools={[layers(false, onToggle), null, false]} />
      </>,
    );
    const first = seen.at(-1)!;
    expect(first.map((i) => i.id)).toEqual(['layers']);
    // The same tools, a fresh toggle and icon: nothing new for Tools or the bar.
    rerender(
      <>
        <Door />
        <Corner tools={[layers(false, vi.fn()), null]} />
      </>,
    );
    expect(seen.at(-1)).toBe(first);
    // Its panel opening: a new item, pressed.
    rerender(
      <>
        <Door />
        <Corner tools={[layers(true, onToggle)]} />
      </>,
    );
    expect(seen.at(-1)![0]!.active).toBe(true);
    // Its press reads the newest toggle.
    const button = document.createElement('button');
    seen.at(-1)![0]!.onSelect(button);
    expect(onToggle).toHaveBeenCalledWith(button);
    rerender(
      <>
        <Door />
        <Corner tools={[null]} />
      </>,
    );
    expect(seen.at(-1)).toEqual([]);
  });
});

describe('defaultPinIds', () => {
  it('orders the default pins by the corner’s old order, ties as offered', () => {
    const item = (id: string, cornerOrder?: number, pinnedByDefault = true) =>
      ({ id, cornerOrder, pinnedByDefault }) as ChromeToolsItem;
    expect(
      defaultPinIds([
        item('layers', CORNER_ORDER.layers),
        item('search', undefined, false),
        item('collaborate', CORNER_ORDER.collaborate),
        item('timer', CORNER_ORDER.session),
        item('vote', CORNER_ORDER.session),
        item('ai'),
      ]),
    ).toEqual(['ai', 'timer', 'vote', 'collaborate', 'layers']);
  });
});
