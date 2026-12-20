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

export function SiteCornerActions(props: EditorCornerActionsProps) {
  const { site, canEdit } = useSite();
  const right = useSiteRightPanel(canEdit);
  const joined = site !== null && right.content !== null;
  return (
    <EditorCornerActions
      {...props}
      presence={<SitePresence />}
      {...(joined ? { joinedWidth: right.width } : {})}
    />
  );
}
