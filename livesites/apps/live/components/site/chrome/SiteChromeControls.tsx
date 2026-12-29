'use client';
// The editor's own controls, at the Pages sidebar's foot (docs/specs/004-interface-design/site-editor.md "Pages
// sidebar"): what the bottom bar held before livesites dropped it. Where the site is live (a press opens Publish), then
// Learn, Tools (Search, Automations), Settings, Send Feedback, the bell and Light and Dark, the same cluster every
// editor's bar draws (ChromeControls), icons alone with their hover cards in the sidebar's width.
import { openSearchWithPrefetch } from '@liveworkspace/workbench/lib/open-search';
import { ChromeControls } from '@/components/chrome/ChromeControls';
import { PublishStatusLine } from '@/components/publish/PublishStatusLine';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';
import { track } from '@/lib/telemetry';

// Spread evenly across the sidebar's width (Thomas, 2026-12-20: "the icons are randomly spaced"): the cluster fills
// the row with the same space between every two controls, the bell and Light and Dark each their own place (their pair
// laid straight into the row), every control 32 px square with no margin of its own, and the first lined up with the
// rows' glyphs.
const SPREAD =
  'flex items-center px-1 [&_[data-chrome-controls]]:flex [&_[data-chrome-controls]]:w-full [&_[data-chrome-controls]]:items-center [&_[data-chrome-controls]]:justify-between [&_[data-chrome-pair]]:contents [&_[data-chrome-controls]_:is(button,a)]:m-0 [&_[data-chrome-controls]_:is(button,a)]:size-8 [&_[data-chrome-controls]_:is(button,a)]:min-w-8';

export function SiteChromeControls({
  publishLine = true,
  vertical = false,
  spread = true,
}: {
  publishLine?: boolean;
  // Down the Pages rail, one above another.
  vertical?: boolean;
  // Spread across the width (the sidebar's foot); a phone's sheet, which shows fewer, keeps them together.
  spread?: boolean;
}) {
  const ctx = useOptionalEditorContext();
  if (!ctx) return null;
  const publishing = ctx.hydrated && !!ctx.designId && ctx.can.level === 'edit';
  return (
    <div
      data-site-chrome-controls=""
      className={
        vertical
          ? 'flex shrink-0 flex-col items-center gap-1 border-t border-slate-100 pt-1.5 dark:border-slate-800 [&_[data-chrome-controls]]:flex-col [&_[data-chrome-controls]_span]:flex-col'
          : 'flex shrink-0 flex-col gap-1 border-t border-slate-100 px-2 pb-2 pt-1.5 dark:border-slate-800'
      }
    >
      {publishLine && publishing ? (
        <div className="flex min-w-0 [&_[data-publish-status]]:w-full [&_[data-publish-status]]:px-1.5">
          <PublishStatusLine />
        </div>
      ) : null}
      <div
        className={
          vertical ? 'flex flex-col items-center' : spread ? SPREAD : 'flex items-center gap-1'
        }
      >
        <ChromeControls
          onOpenSearch={() => openSearchWithPrefetch(ctx.setSearchOpen, ctx.loadAllTabs)}
          onOpenSettings={() => {
            ctx.setSettingsOpen(true);
            track('UI', 'Opened', 'Settings');
          }}
          settingsLabel="Application settings"
          settingsDescription="Your editor preferences. They follow your account, not this site."
          github={false}
          appearance={!ctx.workbench}
        />
      </div>
    </div>
  );
}
