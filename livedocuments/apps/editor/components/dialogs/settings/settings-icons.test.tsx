import { describeSettingsIcons } from '@liveworkspace/editor-suites/settings-icons-suite';
import { SETTINGS_TILES } from '@liveworkspace/workbench/components/dialogs/settings/settings-icons';
import { SETTINGS_KIT } from './settings-kit';

// docs/specs/004-interface-design/iconography.md "Guarding", with this editor's Glyph.
describeSettingsIcons(SETTINGS_TILES, SETTINGS_KIT);
