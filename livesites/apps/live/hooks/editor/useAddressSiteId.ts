// The site id the editor's address names (/site/<id>), for the moment before the load has set the context's: a store
// snapshot rather than a `typeof window` guard in render (react-state-and-effects.md "Rendering in the browser
// only"), so the prerender sees none and the browser's first commit sees the address's, as useArchivedAddress does.
import { useSyncExternalStore } from 'react';
import { siteIdFromPath } from '@/lib/legacy-editor-path';

// The address changes only by a navigation, which renders the editor again: nothing to subscribe to.
const subscribe = () => () => {};
const fromAddress = () => siteIdFromPath(window.location.pathname).id;
const none = () => null;

export function useAddressSiteId(): string | null {
  return useSyncExternalStore(subscribe, fromAddress, none);
}
