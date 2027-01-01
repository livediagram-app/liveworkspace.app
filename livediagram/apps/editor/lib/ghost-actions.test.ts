import { describe, expect, it, vi } from 'vitest';
import { createShape, renderElementsToSvg, type Element } from '@livediagram/document';
import { takeConceptRowEdit } from '@liveworkspace/workbench/lib/concept-row-edit';
import { ghostActions } from './ghost-actions';
import { sharedGhostSlots } from './ghost-slots';
import { placeGhosts, type NextGhost } from './next-ghosts';

// docs/specs/008-canvas/next-item-ghosts.md "Adding", "Who sees them": a tap calls the growth the diagram already has,
// once, and planning a ghost touches no element, so nothing of it is saved, sent or exported.

const NONE: ReadonlySet<string> = new Set();
const mind = { ...createShape('mind-node', 0, 0), id: 'm' } as Element;
const step = { ...createShape('diamond', 0, 0), id: 's', flowchartId: 's' } as Element;
const stack = { ...createShape('layer-stack', 0, 0), id: 'l' } as Element;
const ghostsOf = (el: Element, others: Element[] = []): NextGhost[] =>
  placeGhosts(sharedGhostSlots([el, ...others], el.id, NONE)!, 1);

function session(readOnly = false) {
  const deps = {
    elements: () => [mind, step, stack],
    readOnly,
    canGrow: vi.fn(() => true),
    growMindNode: vi.fn(),
    growFlowchartStep: vi.fn(),
    appendRow: vi.fn(),
    scrollIntoView: vi.fn(),
  };
  return { deps, actions: ghostActions(deps) };
}

describe('ghostActions', () => {
  it('grows a map as Tab does', () => {
    const { deps, actions } = session();
    actions.add('m', ghostsOf(mind)[0]!, { edit: true });
    expect(deps.growMindNode).toHaveBeenCalledExactlyOnceWith('m', 'child', { edit: true });
  });

  it('grows a flowchart by the shape and the exit the ghost shows', () => {
    const { deps, actions } = session();
    actions.add('s', ghostsOf(step)[1]!, { edit: false });
    expect(deps.growFlowchartStep).toHaveBeenCalledExactlyOnceWith('s', 'next', 'process', {
      exit: 'No',
      edit: false,
    });
  });

  it('adds a row where the ghost was, scrolls to it and asks for its words to open', () => {
    const { deps, actions } = session();
    const [ghost] = ghostsOf(stack);
    actions.add('l', ghost!, { edit: false });
    expect(deps.appendRow).toHaveBeenCalledExactlyOnceWith('l', { grow: true });
    const { x, y, width, height } = ghost!.rect;
    expect(deps.scrollIntoView).toHaveBeenCalledExactlyOnceWith(x, y, width, height * 2);
    const rows = stack.type === 'shape' ? stack.conceptRows!.length : 0;
    expect(takeConceptRowEdit('l', rows + 1)).toBe(rows);
  });

  it('fits the row inside when there was only room for a chip', () => {
    const { deps, actions } = session();
    actions.add('l', { ...ghostsOf(stack)[0]!, form: 'chip' }, { edit: false });
    expect(deps.appendRow).toHaveBeenCalledExactlyOnceWith('l', { grow: false });
    expect(deps.scrollIntoView).not.toHaveBeenCalled();
  });

  it('lets a read-only session that may grow add to maps and flowcharts, not to a graphic', () => {
    const { actions } = session(true);
    expect([mind, step, stack].map(actions.can)).toEqual([true, true, false]);
    expect(actions.can({ ...createShape('square', 0, 0), id: 'sq' })).toBe(false);
  });
});

describe('a ghost is no element', () => {
  it.each([mind, step, stack].map((el) => [el.id, el] as const))(
    'planning %s changes nothing the document holds or exports',
    (_id, el) => {
      const elements = [structuredClone(el)];
      const before = JSON.stringify(elements);
      const svg = renderElementsToSvg({ id: 't', name: 'T', elements });
      expect(sharedGhostSlots(elements, el.id, NONE)!.slots.length).toBeGreaterThan(0);
      expect(JSON.stringify(elements)).toBe(before);
      expect(renderElementsToSvg({ id: 't', name: 'T', elements })).toBe(svg);
    },
  );
});
