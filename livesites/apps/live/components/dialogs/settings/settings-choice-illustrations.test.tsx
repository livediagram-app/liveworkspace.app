// @vitest-environment jsdom
import { describeChoiceIllustrations } from '@liveworkspace/editor-suites/settings-illustrations-suite';
import { SETTINGS_CATEGORIES } from './settings-catalogue';

// docs/specs/007-editor/user-preferences.md, over this editor's own catalogue.
describeChoiceIllustrations(SETTINGS_CATEGORIES);
