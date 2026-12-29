'use client';
// The Pages sheet on a phone (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): the same site map, Add
// Page pinned under it in the desktop sidebar's outline, and the editor's controls, from the toolbar's Pages button. A press on a page shows it and closes the sheet.
import { lucidePlus } from '@liveworkspace/icons/lucide';
import {
  CONTENTS_FOOT_BUTTON,
  CONTENTS_FOOT_IDLE,
} from '@liveworkspace/workbench/components/canvas/contents-foot';
import { lucideGlyph } from '@livesites/ui';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';
import { SitePanel } from '../site-ui';
import { useSite } from '../useSite';
import { SiteChromeControls } from '../chrome/SiteChromeControls';
import { SiteMapList } from './SiteMapList';
import { AddPageForm } from './AddPageForm';
import { usePageActions } from './usePageActions';

const Plus = lucideGlyph(lucidePlus, 16);

export function SitePagesSheet() {
  const { site, canEdit, commit } = useSite();
  const actions = usePageActions();
  const adding = useSiteEditor((s) => s.addingPage);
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
          {canEdit ? (
            <div className="border-t border-slate-100 p-3 dark:border-slate-800">
              {adding && adding.parentId === null ? (
                <AddPageForm
                  site={site}
                  parentId={null}
                  onDone={(added) => {
                    setSiteEditor({ addingPage: null });
                    if (added) {
                      actions.add(added.title, null, added.route);
                      close();
                    }
                  }}
                />
              ) : (
                <button
                  type="button"
                  data-site-add-page=""
                  disabled={actions.full}
                  onClick={() => setSiteEditor({ addingPage: { parentId: null } })}
                  className={`optical-edges ${CONTENTS_FOOT_BUTTON} ${CONTENTS_FOOT_IDLE} min-h-11 w-full px-2.5 py-2`}
                >
                  <Plus />
                  Add Page
                </button>
              )}
            </div>
          ) : null}
          <SiteChromeControls spread={false} />
        </>
      }
    >
      <SiteMapList
        inlineAdd
        site={site}
        canEdit={canEdit}
        actions={actions}
        commit={commit}
        onShown={close}
      />
    </SitePanel>
  );
}
