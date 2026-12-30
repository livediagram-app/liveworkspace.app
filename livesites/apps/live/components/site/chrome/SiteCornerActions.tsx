'use client';
// The Share card at the top right (docs/specs/004-interface-design/site-editor.md "Joined to the corners"): the
// workbench's corner card, who is here first in it, and while the right panel is open the panel's head row, joined to
// it as the menu box is joined to the Pages sidebar. Nothing open, it stands alone.
import {
  EditorCornerActions,
  type EditorCornerActionsProps,
} from '@liveworkspace/workbench/components/chrome/EditorCornerActions';
import { useSite } from '../useSite';
import { useSiteRightPanel } from './right-panel';
import { SitePresence } from './SitePresence';
import { loadFade } from './load-fade';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';

export function SiteCornerActions(props: EditorCornerActionsProps) {
  const { site, canEdit } = useSite();
  const right = useSiteRightPanel(canEdit);
  const joined = site !== null && right.content !== null;
  // Publish, Share and Call wait on the load: the card is held unseen until it lands, then fades in whole, so the
  // category bar beside it never moves aside as it fills (site-editor.md "Opening a site moves nothing"). Stacked as
  // the card's own layer is, so nothing passes over it while it fades.
  const landed = useOptionalEditorContext()?.hydrated !== false;
  return (
    <div className={`relative z-[var(--z-modal)] h-0 ${loadFade(landed)}`}>
      <EditorCornerActions
        {...props}
        presence={<SitePresence />}
        {...(joined ? { joinedWidth: right.width } : {})}
      />
    </div>
  );
}
