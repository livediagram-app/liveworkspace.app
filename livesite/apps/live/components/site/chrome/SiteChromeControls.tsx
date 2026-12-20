'use client';
// The editor's own controls, at the Pages sidebar's foot (docs/specs/004-interface-design/site-editor.md "Pages
// sidebar"): what the bottom bar held before livesite dropped it. Where the site is live (a press opens Publish), then
// Learn, Tools (Search, Automations), Settings, Send Feedback, the bell and Light and Dark, the same cluster every
// editor's bar draws (ChromeControls), icons alone with their hover cards in the sidebar's width.
import { openSearchWithPrefetch } from '@liveworkspace/workbench/lib/open-search';
import { ChromeControls } from '@/components/chrome/ChromeControls';
import { PublishStatusLine } from '@/components/publish/PublishStatusLine';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';
import { track } from '@/lib/telemetry';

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
          vertical
            ? 'flex flex-col items-center'
            : spread
              ? 'flex items-center justify-between gap-0.5 [&_[data-chrome-controls]]:w-full [&_[data-chrome-controls]]:justify-between'
              : 'flex items-center gap-1'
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
