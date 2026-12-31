// Where a space's Google Drive card is (liveworkspace/docs/specs/005-drive/drive.md "The space's card"): its page's
// People tab, opened at the card, which the sync icon, the Sync Enabled pill and the reconnect notice all lead to.
import { DRIVE_TEAM_AT } from '@liveworkspace/drive/client';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import type { ExplorerView } from '../views';

export const driveCardView = (space: string, viewerId: string | null): ExplorerView =>
  viewerId !== null && space === myWorkId(viewerId)
    ? { kind: 'people', at: DRIVE_TEAM_AT }
    : { kind: 'team', id: space, tab: 'people', at: DRIVE_TEAM_AT };
