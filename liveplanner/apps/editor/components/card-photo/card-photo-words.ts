// Add from Photo's words and small helpers the dialog's parts share (docs/specs/026-plan/card-from-photo.md).
import { AI_CREDIT_COSTS } from '@liveworkspace/subscription';
import type { AiSourceEvent } from '@liveworkspace/settings-ui/ai-source';
import { requestOpenSettings } from '@liveworkspace/workbench/lib/open-settings';
import type { EntryAdd } from '@/components/plan/CardEntryBox';
import { track } from '@/lib/telemetry';

export const CARD_PHOTO_HELP = '/help/plan/card-from-photo/';
export const CARD_PHOTO_SIGN_IN = 'Sign in to add cards from photos. Your plan stays as it is.';
export const NEEDS_TITLE = 'Give the card a title.';
export const CREDIT = `A photo uses ${AI_CREDIT_COSTS.ask} AI credit${AI_CREDIT_COSTS.ask === 1 ? '' : 's'}.`;

/** Where the dialog adds: the cell, its column's name, its lane's, its first type, and a photo already chosen. */
export type CardPhotoAt = {
  status: string;
  laneKey: string;
  columnName: string;
  laneLabel?: string;
  firstTypeId: string;
  add: EntryAdd;
  // A photo dropped on the cell, or taken with the camera straight from the button.
  file?: File;
  more?: boolean;
};

export const openAiSettings = () => requestOpenSettings('ai');
export const trackSource = (event: AiSourceEvent) =>
  event === 'opened'
    ? track('UI', 'Opened', 'AiSourceSettings')
    : track('UI', 'Added', 'AiSourceKey');

export const loadCodec = async () =>
  (
    await import('@liveworkspace/workbench/lib/import-images/browser-codec')
  ).createBrowserImageCodec();
