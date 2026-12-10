'use client';

// Exports of linked shapes (docs/specs/009-elements/data-links.md "Copies, exports and templates"): drawn as the
// exporter sees them (the live look when they can read the plan, else the last saved), with no link and no values.
import { useContext } from 'react';
import { withoutDataLinks, type Element } from '@livediagram/document';
import { DataLinkStoreContext, type DataLinkStore } from './data-link-store';
import { seenWithLook } from './data-link-view';

export function elementsForExport(
  elements: readonly Element[],
  store: Pick<DataLinkStore, 'view'> | null,
): Element[] {
  const seen = store ? elements.map((el) => seenWithLook(el, store.view(el.id))) : elements;
  return withoutDataLinks(seen);
}

/** The open editor's export mapping: the elements as seen, links dropped. */
export function useDataLinkExport(): (elements: readonly Element[]) => Element[] {
  const store = useContext(DataLinkStoreContext);
  return (elements) => elementsForExport(elements, store);
}
