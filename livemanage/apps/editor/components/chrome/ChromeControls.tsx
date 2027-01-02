'use client';

// The foot's right-hand corner, the one every editor has: Tools, Settings, Send Feedback, the notification list and the
// appearance (liveworkspace/docs/specs/004-index/footer-tools-menu.md).
import { useAutomationsToolsItem } from '@liveworkspace/automations-ui/automations-tools-item';
import { FeedbackControl } from '@liveworkspace/feedback/control';
import { ToastBell } from '@liveworkspace/ui/toast';
import { AppearanceToggle } from '@liveworkspace/workbench/components/chrome/AppearanceToggle';
import {
  CHROME_BTN,
  CHROME_BTN_LABELLED,
  CHROME_CLUSTER,
  CHROME_PHONE_HIDDEN_PAIR,
} from '@liveworkspace/workbench/components/chrome/chrome-button';
import { ChromeSettingsButton } from '@liveworkspace/workbench/components/chrome/ChromeSettingsButton';
import {
  ChromeToolsMenu,
  type ChromeToolsItem,
} from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import {
  SearchGlyph,
  SettingsIcon,
} from '@liveworkspace/workbench/components/chrome/tab-bar-icons';
import { useAppearance } from '@/hooks/ui/useAppearance';

/** A phone's foot has only Tools and Settings here, so each takes its 44px by 44px from the side with no neighbour, and
 *  from above, as the screen ends below (livemanage/docs/specs/004-interface-design/person-page.md). Nothing is drawn larger. */
const PHONE_PADS = [
  'max-sm:pointer-coarse:[&_button]:before:!-top-3 max-sm:pointer-coarse:[&_button]:before:!-bottom-1',
  'max-sm:pointer-coarse:[&_button:not([data-chrome-settings])]:before:!-left-3',
  'max-sm:pointer-coarse:[&_[data-chrome-settings]]:before:!-right-3',
].join(' ');

export function ChromeControls({
  labelled,
  onOpenSearch,
  onOpenSettings,
}: {
  labelled: boolean;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
}) {
  const button = labelled ? `${CHROME_BTN} ${CHROME_BTN_LABELLED}` : CHROME_BTN;
  const search: ChromeToolsItem = {
    id: 'search',
    group: 'find',
    label: 'Search…',
    description: 'Find people, files and things to do.',
    icon: <SearchGlyph />,
    onSelect: onOpenSearch,
  };
  const automations = useAutomationsToolsItem();
  const appearance = useAppearance();
  return (
    <div data-chrome-controls="" className={`${CHROME_CLUSTER} ${PHONE_PADS}`}>
      <ChromeToolsMenu app="livemanage" labelled={labelled} items={[search, automations]} />
      <ChromeSettingsButton
        onOpen={onOpenSettings}
        label="Application settings"
        description="Your livemanage preferences. They follow your account, not this person."
        className={button}
      >
        <SettingsIcon />
      </ChromeSettingsButton>
      <FeedbackControl app="livemanage" className={button} />
      <span className={CHROME_PHONE_HIDDEN_PAIR}>
        <ToastBell className={button} />
        <AppearanceToggle app="livemanage" {...appearance} className={button} />
      </span>
    </div>
  );
}
