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
    <div data-chrome-controls="" className={CHROME_CLUSTER}>
      <ChromeToolsMenu app="livepeople" labelled={labelled} items={[search, automations]} />
      <ChromeSettingsButton
        onOpen={onOpenSettings}
        label="Application settings"
        description="Your livepeople preferences. They follow your account, not this person."
        className={button}
      >
        <SettingsIcon />
      </ChromeSettingsButton>
      <FeedbackControl app="livepeople" className={button} />
      <span className={CHROME_PHONE_HIDDEN_PAIR}>
        <ToastBell className={button} />
        <AppearanceToggle app="livepeople" {...appearance} className={button} />
      </span>
    </div>
  );
}
