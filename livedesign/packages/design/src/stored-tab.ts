// The shared stored-tab and element-link migrations (@liveworkspace/design-model), over a design's links.
import {
  createStoredTabMigration,
  migrateIncomingElements as migrateIncoming,
} from '@liveworkspace/design-model/stored-tab';
import { createLinkMigration } from '@liveworkspace/design-model/legacy-links';
import type { Element } from './element-types';

export const { upgradeLegacyLinks, downgradeLinks } = createLinkMigration('design', 'designId');
export const { migrateStoredTab, migrateIncomingTab } = createStoredTabMigration({
  upgradeLegacyLinks,
});
export const migrateIncomingElements = migrateIncoming<Element>;
