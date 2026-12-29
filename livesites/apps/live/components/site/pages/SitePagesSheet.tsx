'use client';
// The Pages sheet on a phone (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): the same site map, Add
// Page and Preview pinned under it in the desktop sidebar's outline, and the editor's controls, from the toolbar's Pages button. A press on a page shows it and closes the sheet.
// Add Page (and a row's Add Page Inside) opens its own drawer over the sheet (AddPagePopover), never fields inline.
import { lucidePlus } from '@liveworkspace/icons/lucide';
import {
  CONTENTS_FOOT_BUTTON,
  CONTENTS_FOOT_IDLE,
  CONTENTS_FOOT_ROW,
  CONTENTS_FOOT_SQUARE_REST,
} from '@liveworkspace/workbench/components/canvas/contents-foot';
import { lucideGlyph } from '@livesites/ui';
import { setSiteEditor } from '../site-editor-store';
import { SitePanel } from '../site-ui';
import { useSite } from '../useSite';
import { PreviewButton } from '../preview/PreviewButton';
import { SiteChromeControls } from '../chrome/SiteChromeControls';
import { SiteMapList } from './SiteMapList';
import { AddPagePopover } from './AddPagePopover';
import { usePageActions } from './usePageActions';

const Plus = lucideGlyph(lucidePlus, 16);

// Preview beside Add Page: the foot square's outline at a finger's 44 px, Add Page's height here.
const SHEET_SQUARE = `flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition focus-visible:outline-2 focus-visible:outline-brand-600 ${CONTENTS_FOOT_SQUARE_REST}`;

export function SitePagesSheet() {
  const { site, canEdit, commit } = useSite();
  const actions = usePageActions();
  if (!site) return null;
  const close = () => setSiteEditor({ panel: null, addingPage: null });
  return (
    <SitePanel
      name="Pages"
      title="Pages"
      help="workingWithPages"
      onClose={close}
      footer={
        <>
          <div data-site-pages-foot="" className={CONTENTS_FOOT_ROW}>
            {canEdit ? (
              <button
                type="button"
                data-site-add-page=""
                disabled={actions.full}
                onClick={() => setSiteEditor({ addingPage: { parentId: null } })}
                className={`optical-edges ${CONTENTS_FOOT_BUTTON} ${CONTENTS_FOOT_IDLE} min-h-11 min-w-0 flex-1 px-2.5 py-2`}
              >
                <Plus />
                <span className="truncate">Add Page</span>
              </button>
            ) : (
              <span className="flex-1" />
            )}
            <PreviewButton square={SHEET_SQUARE} />
          </div>
          <SiteChromeControls spread={false} />
        </>
      }
    >
      <SiteMapList
        site={site}
        canEdit={canEdit}
        actions={actions}
        commit={commit}
        onShown={close}
      />
      {canEdit ? <AddPagePopover site={site} actions={actions} onAdded={close} /> : null}
    </SitePanel>
  );
}
