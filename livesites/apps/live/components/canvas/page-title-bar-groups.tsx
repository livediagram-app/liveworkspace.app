// A page's title bar buttons (CanvasPages, PageTitleBar): the page kind's own tools in one group, then the
// lock and the cog that opens its panel (PagePanel).
import type { ReactNode } from 'react';
import { PageLockButton } from '@/components/canvas/PageLockButton';
import type { LaidOutPage } from '@livesites/design';
import type { PageEdits, PagesModeView } from '@/hooks/editor/usePagesMode';
import type { QuickStylePhoneRows } from '@/lib/quick-style-bar-slots';
import type { setPageBackgroundPreview } from '@/lib/page-background-preview';
import { PageBackgroundButton } from './PageBackgroundButton';
import { appearanceRows, PageAppearanceButton } from './PageAppearanceButton';
import { PageLayoutsButton } from './PageLayoutsButton';
import { PageDeviceButton } from './wireframe/PageDeviceButton';
import type { pageChromeLayout } from './page-chrome-layout';

export function pageTitleBarGroups({
  page,
  view,
  edit,
  layout: { locked, pageButtons, deviceButton, buttons, labelled, appearanceLabelled },
  mobile,
  quickStylePhone,
  cog,
  ask,
  askOf,
  setPreview,
}: {
  page: LaidOutPage;
  view: PagesModeView;
  edit: PageEdits;
  layout: ReturnType<typeof pageChromeLayout>;
  mobile: boolean;
  quickStylePhone: QuickStylePhoneRows | null;
  // The cog that opens the page's panel, made by CanvasPages, which keeps each one.
  cog: ReactNode;
  ask: (pageId: string, row: string) => void;
  askOf: (pageId: string, row: string) => number;
  setPreview: (next: Parameters<typeof setPageBackgroundPreview>[0]) => void;
}): readonly (readonly ReactNode[])[] {
  return [
    [
      // On a phone a wireframe page's looks gather under Appearance, their own
      // controls mounted headless.
      mobile ? (
        <PageAppearanceButton
          key="appearance"
          pageId={page.id}
          rows={appearanceRows(buttons)}
          device={page.device ?? 'iphone'}
          labelled={appearanceLabelled}
          selected={quickStylePhone?.pageId === page.id ? quickStylePhone : null}
          onPick={(row) => ask(page.id, row)}
        />
      ) : null,
      // A wireframe page's Device (PageDeviceButton).
      deviceButton ? (
        <PageDeviceButton
          key="device"
          page={page}
          labelled={labelled}
          headless={mobile}
          openRequest={askOf(page.id, 'device')}
          onDevice={(patch) => edit.setDevice(page.id, patch)}
          frameTheme={view.frameTheme}
        />
      ) : null,
      // A wireframe page's Layouts (PageLayoutsButton).
      pageButtons ? (
        <PageLayoutsButton
          key="layouts"
          page={page}
          labelled={labelled}
          headless={mobile}
          openRequest={askOf(page.id, 'layout')}
          onApply={(layout) => void edit.applyLayout(page.id, layout)}
          onPreview={(layout, how) => edit.previewLayout(page.id, layout, how)}
        />
      ) : null,
      // A wireframe page's Background (PageBackgroundButton).
      pageButtons ? (
        <PageBackgroundButton
          key="background"
          page={page}
          labelled={labelled}
          headless={mobile}
          openRequest={askOf(page.id, 'background')}
          themePresets={view.themeBackgrounds}
          onBackground={(patch) => edit.setBackground(page.id, patch)}
          onPreview={(patch) => setPreview(patch ? { pageId: page.id, patch } : null)}
          applyToAll={{
            reach: edit.applyToAllReach(page.id),
            onApply: () => edit.applyBackgroundToAll(page.id),
          }}
        />
      ) : null,
      // An upright tablet keeps its own buttons, and gains Appearance for the selection's Quick Style rows alone
      // (quick-style-panel.md "On a tablet, in Appearance too").
      !mobile && buttons.selected ? (
        <PageAppearanceButton
          key="appearance-selected"
          pageId={page.id}
          rows={[]}
          device={page.device ?? 'iphone'}
          labelled={labelled}
          selected={quickStylePhone}
          onPick={(row) => ask(page.id, row)}
        />
      ) : null,
    ],
    [
      // No lock on a phone: the cog sheet holds it (PagePanel's actions).
      mobile ? null : (
        <PageLockButton
          key="lock"
          locked={locked}
          labelled={labelled}
          onToggle={() => edit.setLocked(page.id, !locked)}
        />
      ),
      cog,
    ],
  ];
}
