// The one tab a new site is made with in the editor (docs/specs/007-editor/new-site-route.md): no element and one blank
// page, in the theme as the viewer's appearance shows it. `@livesites/templates` buildBlankTab is its twin for the api
// and the agents, which have no viewer.
import type { Tab } from '@livesites/design';
import { getTheme } from './themes';

// themeId is a string, not a ThemeId: a stored id may name no built-in theme, which getTheme resolves to the default.
export function blankTab(themeId: string, tabId: string, name: string): Tab {
  const theme = getTheme(themeId);
  return {
    id: tabId,
    name,
    elements: [],
    theme: themeId,
    backgroundColor: theme.backgroundColor,
    backgroundPattern: theme.backgroundPattern,
    patternColor: theme.patternColor,
    ...(theme.backgroundOpacity != null ? { backgroundOpacity: theme.backgroundOpacity } : {}),
    templateChosen: true,
    opensIn: 'pages',
  };
}
