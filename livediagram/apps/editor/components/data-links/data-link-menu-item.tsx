'use client';

// Link to Data in the element's Resources (docs/specs/009-elements/data-links.md "Link to Data"): after Live Status,
// before Send to Plan, to an Editor on an unlocked shape that takes a badge, signed in, not offline, not in an embed or
// a Community post. On a linked shape it opens Data Rules. The Resources rows are built outside React, so the open
// editor's store is reached here, as Send to Plan's is: one editor runs per page.
import { isSelfDrawingShape, type BoxedElement } from '@livediagram/document';
import { SheetLinkIcon } from '@liveworkspace/ui';
import type { ResourceOption } from '@liveworkspace/workbench/components/palette/element-resources';
import type { DataLinkStore } from './data-link-store';

let active: { store: DataLinkStore; offered: boolean } | null = null;

/** The open editor's data-link store, and whether this session may link (DataLinksHost sets it). */
export function setActiveDataLinks(next: { store: DataLinkStore; offered: boolean } | null): void {
  active = next;
}

export function dataLinkMenuItem(target: BoxedElement): ResourceOption | null {
  if (!active?.offered || !active.store.actions.canEdit) return null;
  if (target.type !== 'shape' || isSelfDrawingShape(target.shape) || target.locked === true)
    return null;
  const { store } = active;
  const linked = target.dataLink !== undefined;
  const view = store.view(target.id);
  const where =
    view && (view.state === 'live' || view.state === 'missing')
      ? `${view.read.itemName} › ${view.read.sourceName}`
      : view?.state === 'locked'
        ? "Linked to a plan you can't open"
        : 'Linked to a plan';
  return {
    key: 'data-link',
    name: 'Link to Data',
    label: linked ? 'Data Rules…' : 'Link to Data…',
    icon: <SheetLinkIcon size={16} />,
    on: linked,
    detail: 'Follow a row or card in a plan',
    state: linked ? where : 'Not linked yet',
    run: () => (linked ? store.actions.openRules(target.id) : store.actions.openLink(target.id)),
  };
}
