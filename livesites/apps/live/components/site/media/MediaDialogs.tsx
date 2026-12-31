'use client';
// Add a Video and Add an Embed, for the picture they were opened on (site-editor-store.ts `mediaFor`): from a new Media
// section, a picture's switch, or Replace. What is added goes to the picture's Desktop base as one undo step.
import { setNodeProps, type NodeProps } from '@livesites/design/site';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { track } from '@/lib/telemetry';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';
import { useSite } from '../useSite';
import { AddEmbedDialog } from './AddEmbedDialog';
import { AddVideoDialog } from './AddVideoDialog';
import { pictureAt } from './media-edits';

export function MediaDialogs() {
  const at = useSiteEditor((s) => s.mediaFor);
  const { site, commit, canEdit } = useSite();
  const ctx = useOptionalEditorContext();
  const node = at && site ? pictureAt(site, at) : null;
  if (!at || !node || !canEdit) return null;
  const close = () => setSiteEditor({ mediaFor: null });
  const add = (patch: NodeProps) => {
    commit((s) => setNodeProps(s, at.sectionId, at.nodeId, 'desktop', patch));
    setSiteEditor({ mediaFor: null, selection: { sectionId: at.sectionId, nodeId: at.nodeId } });
    track('Element', 'Added', at.mode === 'video' ? 'SiteVideo' : 'SiteEmbed');
  };
  const ownerId = ctx?.selfParticipant?.id ?? null;
  const key = `${at.nodeId}:${at.mode}`;
  return at.mode === 'video' ? (
    <AddVideoDialog key={key} ownerId={ownerId} props={node.props} onAdd={add} onClose={close} />
  ) : (
    <AddEmbedDialog
      key={key}
      ownerId={ownerId}
      siteId={ctx?.siteId ?? null}
      site={site}
      props={node.props}
      choosing={!!at.choosing}
      onAdd={add}
      onClose={close}
    />
  );
}
