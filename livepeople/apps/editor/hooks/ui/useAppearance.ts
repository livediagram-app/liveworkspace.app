'use client';

import { APPEARANCE_STORE } from '@livepeople/ui/appearance-store';
import { APPEARANCE_LABEL, useAppearanceStore } from '@liveworkspace/ui';
import { track } from '@/lib/telemetry';

export const useAppearance = () =>
  useAppearanceStore(APPEARANCE_STORE, (next) => track('UI', 'Toggled', APPEARANCE_LABEL[next]));
