// What a new site starts from outside its site model (docs/specs/030-site/section-library.md "The fork's template
// kinds"): the tab it is made with, its untitled name, and the fork's template kinds as aliases. The site templates
// and the Section Library are at @livesites/templates/site.
export { templateKindOf, type TemplateKind } from './templates';
export { buildBlankTab } from './blank-tab';
export { isUntitledSiteName, UNTITLED_SITE_NAME } from './legacy-untitled';
