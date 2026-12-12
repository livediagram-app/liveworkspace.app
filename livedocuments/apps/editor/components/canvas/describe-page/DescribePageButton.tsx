'use client';

// Describe a Page's button (docs/specs/007-editor/describe-a-page.md "The button"): in Contents' foot, after Add Page
// and before Contents Options, a square button the cog's size with the AI sparkle, named for the tab's kind ("Describe a
// Slide"). An Editor's (Contents gives a Participant and a Viewer no foot to hold it); disabled at the page limit, as
// Add Page is. Signed in, it opens Describe (DescribeHost: one page, or the whole document); a guest's wears the Sign
// In badge and opens the sign-in gate (describe-a-page.md "A guest"). The dialog's code loads only once it is pressed.
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { pageKindOf, pageLimitWords, type PageKind } from '@livedocuments/document';
import { SIGN_IN_BADGE_WORDS, SignInBadge, SparkleIcon, Tooltip } from '@livedocuments/ui';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { useEditorAiScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import type { PageContents } from '@/hooks/ui/usePageContents';
import { track } from '@/lib/telemetry';
import { useAuthLoaded } from './use-auth-loaded';
import { DESCRIBE_PAGE_WORDS } from './describe-page-words';
import { openingScope } from './describe-scope';

const DescribeHost = dynamic(() => import('./DescribeHost').then((m) => m.DescribeHost), {
  ssr: false,
});
const DescribeSignInGate = dynamic(
  () => import('./DescribeSignInGate').then((m) => m.DescribeSignInGate),
  { ssr: false },
);

// The cog's own square beside it (ContentsOptions), so the foot reads as one row of controls.
const SQUARE =
  'flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border transition focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-40';
const REST =
  'border-slate-200 bg-white text-brand-700 hover:border-brand-300 hover:bg-brand-50 active:bg-brand-100 dark:border-slate-700 dark:bg-slate-900 dark:text-brand-300 dark:hover:border-brand-400/60 dark:hover:bg-brand-500/20 dark:hover:text-brand-100 dark:active:bg-brand-500/30';
const OPEN =
  'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-400/60 dark:bg-brand-500/20 dark:text-brand-100';

export function DescribePageButton({
  view,
  contents,
  onMade,
}: {
  view: PagesModeView;
  contents: PageContents;
  // After the page is made (the phone's Contents sheet closes then).
  onMade?: () => void;
}) {
  const { signedIn } = useEditorAiScope();
  // A guest only once sign-in has answered, so a signed-in Editor's button never wears the badge as the page opens.
  const authLoaded = useAuthLoaded();
  const [open, setOpen] = useState<PageKind | null>(null);
  const { lastPage, full } = contents;
  const guest = !signedIn && authLoaded;
  // No AI (describe-a-page.md "No AI"): no button while the person has AI turned off.
  const aiEnabled = useAiEnabled();
  if (!aiEnabled || (!signedIn && !guest) || !lastPage || !contents.canAdd) return null;
  const kind = pageKindOf(lastPage);
  const words = DESCRIBE_PAGE_WORDS[kind];
  const label = full
    ? pageLimitWords(kind)
    : guest
      ? `${words.title} with AI: ${SIGN_IN_BADGE_WORDS}`
      : `${words.title} with AI`;
  return (
    <>
      {/* The badge sits beside the button, not in it, so the sparkle stays the button's one glyph and centred
          (optical-alignment.md); the wrapper holds the corner the badge is drawn on. */}
      <span className="relative flex shrink-0">
        <Tooltip label={label}>
          <button
            type="button"
            aria-label={full ? `${words.title}: ${label}` : label}
            aria-haspopup="dialog"
            data-describe-page-button=""
            disabled={full || (!guest && !view.edit?.addDraftedPage)}
            onClick={() => {
              if (!guest) track('UI', 'Opened', 'DescribePage');
              setOpen(kind);
            }}
            className={`${SQUARE} ${open ? OPEN : REST}`}
          >
            <SparkleIcon size={16} aria-hidden />
          </button>
        </Tooltip>
        {guest ? <SignInBadge /> : null}
      </span>
      {open && guest ? (
        <DescribeSignInGate
          kind={open}
          ask={{
            scope: openingScope(view, open),
            ...(contents.current ? { pageId: contents.current } : {}),
          }}
          onClose={() => setOpen(null)}
        />
      ) : open ? (
        <DescribeHost
          kind={open}
          view={view}
          contents={contents}
          onClose={() => setOpen(null)}
          {...(onMade ? { onMade } : {})}
        />
      ) : null}
    </>
  );
}
