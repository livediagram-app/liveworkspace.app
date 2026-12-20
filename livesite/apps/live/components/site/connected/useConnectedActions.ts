'use client';
// A connected section's own actions (docs/specs/050-connected-content/connected-content.md "On the canvas"): Edit in
// its app, Refresh, Change Source and Disconnect, shared by the section toolbar and the Design panel's From.
import { useMemo } from 'react';
import { isConnected, type SiteSection } from '@livesite/design/site';
import { track } from '@/lib/telemetry';
import { setSiteEditor } from '../site-editor-store';
import { useSite } from '../useSite';
import { disconnectSection } from './connect-actions';
import { refreshConnected } from './connected-store';
import { sourceHref } from './connected-words';

export function useConnectedActions(section: SiteSection | undefined) {
  const { commit } = useSite();
  return useMemo(() => {
    if (!section) return null;
    const id = section.id;
    return {
      href: isConnected(section) ? sourceHref(section.source) : null,
      refresh: () => {
        if (isConnected(section)) refreshConnected(section.source);
      },
      change: () => setSiteEditor({ panel: 'connect', connectFor: id }),
      disconnect: () => {
        commit((s) => disconnectSection(s, id));
        track('Element', 'Unlinked', 'SiteConnected');
      },
    };
  }, [section, commit]);
}
