import { createShape, type Tab } from '@livehuddle/document';
import { describe, expect, it } from 'vitest';
import { clearOfPortals, withLinkedPortal } from './usePortalSetters';

describe('clearOfPortals', () => {
  const source = createShape('portal', 0, 0);
  const step = source.width + 96;

  it('keeps a spot nothing covers', () => {
    expect(clearOfPortals([source], step, source)).toBe(step);
  });

  it('steps past partners already standing there', () => {
    const first = createShape('portal', step, 0);
    const second = createShape('portal', 2 * step, 0);
    expect(clearOfPortals([source, first, second], step, source)).toBe(3 * step);
  });

  it('ignores anything that is not a portal', () => {
    const chair = createShape('chair', step, 0);
    expect(clearOfPortals([source, chair], step, source)).toBe(step);
  });
});

describe('withLinkedPortal', () => {
  const portal = (id: string, portalTarget?: string) => ({
    ...createShape('portal', 0, 0),
    id,
    ...(portalTarget ? { portalTarget } : {}),
  });
  const targetOf = (tabs: Tab[], id: string) =>
    tabs.flatMap((t) => t.elements).find((el) => el.id === id) as { portalTarget?: string };

  it('links the new portal both ways on the active tab', () => {
    const created = portal('new');
    const tabs = [{ id: 'g', name: 'Ground', elements: [portal('a')] }] as Tab[];
    const out = withLinkedPortal(tabs, 'g', 'a', created);
    expect(targetOf(out, 'a').portalTarget).toBe('new');
    expect(targetOf(out, 'new').portalTarget).toBe('a');
  });

  it("releases the source's old partner on another tab", () => {
    const tabs = [
      { id: 'g', name: 'Ground', elements: [portal('a', 'd')] },
      { id: 'l2', name: 'Level 2', elements: [portal('d', 'a')] },
    ] as Tab[];
    const out = withLinkedPortal(tabs, 'g', 'a', portal('new'));
    expect(targetOf(out, 'a').portalTarget).toBe('new');
    expect(targetOf(out, 'd').portalTarget).toBeUndefined();
  });

  it('keeps a tab with nothing to release as it was', () => {
    const other = { id: 'l3', name: 'Level 3', elements: [portal('x', 'y')] } as Tab;
    const tabs = [{ id: 'g', name: 'Ground', elements: [portal('a')] }, other] as Tab[];
    expect(withLinkedPortal(tabs, 'g', 'a', portal('new'))[1]).toBe(other);
  });
});
