'use client';
// A connected section's own actions (docs/specs/050-connected-content/connected-content.md "On the canvas"): Edit in
// its app, Refresh, Change Source and Disconnect, shared by the section toolbar and the Design panel's From.
import { useMemo } from 'react';
import { isConnected, type SiteSection } from '@livesites/design/site';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';
import { useToast } from '@/hooks/ui/useToast';
import { track } from '@/lib/telemetry';
import { setSiteEditor } from '../site-editor-store';
import { useSite } from '../useSite';
import { disconnectSection } from './connect-actions';
import { peekConnected, refreshConnected } from './connected-store';
import { appHome, disconnectToast, sourceHref } from './connected-words';

/** Where a form is filled in publicly: its form link in liveplanner. */
const formHref = (code: string) => `${appHome('form')}/form/${encodeURIComponent(code)}`;

export function useConnectedActions(section: SiteSection | undefined) {
  const { commit } = useSite();
  const toast = useToast();
  const undo = useOptionalEditorContext()?.undo;
  return useMemo(() => {
    if (!section) return null;
    const id = section.id;
    return {
      href: isConnected(section) ? sourceHref(section.source) : null,
      refresh: () => {
        if (isConnected(section)) refreshConnected(section.source);
      },
      change: () => setSiteEditor({ panel: 'connect', connectFor: id }),
      // The section keeps what it last showed, as an ordinary section, one undo step; the toast offers Undo.
      disconnect: () => {
        if (!isConnected(section)) return;
        const last = peekConnected(section.source);
        const content = last && typeof last === 'object' && 'kind' in last ? last : null;
        commit((s) => disconnectSection(s, id, content, { formHref }));
        toast.action({
          key: 'site-section-disconnected',
          message: disconnectToast(section.source),
          actions: undo ? [{ label: 'Undo', onSelect: () => undo() }] : [],
        });
        track('Element', 'Unlinked', 'SiteConnected');
      },
    };
  }, [section, commit, toast, undo]);
}
