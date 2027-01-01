'use client';

// The foot's light / dark button, one for every editor: it cycles Light, Dark and System, its glyph the current setting
// and its hover card where that leaves the app. The app passes its own appearance hook's answer.
import {
  APPEARANCE_LABEL,
  AppearanceIcon,
  appearanceToggleName,
  HoverCard,
  type AppearanceSetting,
} from '@liveworkspace/ui';
import type { AppName } from '@liveworkspace/sites';

const SAYS: Record<AppearanceSetting, string> = {
  light: 'is light.',
  dark: 'is dark.',
  system: 'follows your device setting.',
};

export function AppearanceToggle({
  app,
  setting,
  cycle,
  className,
}: {
  app: AppName;
  setting: AppearanceSetting;
  cycle: () => void;
  className: string;
}) {
  return (
    <HoverCard
      title={`Appearance: ${APPEARANCE_LABEL[setting]}`}
      description={`${app} ${SAYS[setting]}`}
    >
      <button
        type="button"
        onClick={cycle}
        aria-label={appearanceToggleName(setting)}
        className={className}
      >
        <AppearanceIcon setting={setting} />
      </button>
    </HoverCard>
  );
}
