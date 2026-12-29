'use client';

// The Tab Style dialog's shared frame (liveworkspace/docs/specs/011-workbench/tab-style.md "What is shared",
// "Placement"): the Style popover (TabStylePopover) in its modal kind, hanging from what opened it on a screen 640 px
// wide and up, the centred dialog without it, a bottom sheet on a phone, with Show Me in its header.

import { TabStylePopover } from './TabStylePopover';
import { TAB_STYLE_TITLE, type TabStyleFrame, type TabStyleFrameParts } from './tab-style-profile';

export function TabStyleModal({
  frame,
  title,
  dialogTitle = title,
  subtitle,
  help,
  tourApi,
  onClose,
  onBack,
  backLabel,
  children,
}: TabStyleFrameParts & { frame: Extract<TabStyleFrame, { kind: 'modal' }> }) {
  // Show Me: the tour of the home, run on this dialog.
  const { useTabStyleTour, TabStyleShowMeButton, TabStyleTourStage } = frame.tour;
  const tour = useTabStyleTour(tourApi);
  return (
    <TabStylePopover
      opener={frame.opener}
      // "Appearance" is the VIEWER's own light / dark chrome, so this dialog, the tab's look shared with everyone,
      // takes the name of the section that opens it.
      label={dialogTitle === TAB_STYLE_TITLE ? 'Tab style' : dialogTitle}
      title={title}
      subtitle={subtitle}
      actions={<TabStyleShowMeButton tour={tour} />}
      help={help}
      onClose={onClose}
      onBack={onBack}
      backLabel={backLabel}
      // While Show Me runs, Escape is the tour's, never the dialog's.
      escape={!tour.active}
      after={<TabStyleTourStage tour={tour} />}
    >
      {children}
    </TabStylePopover>
  );
}
