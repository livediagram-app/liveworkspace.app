// The editor link that makes a site template straight into a new site, skipping Start a Site
// (docs/specs/007-editor/new-design-route.md, docs/specs/030-site/section-library.md "Site templates"): what the
// marketing site's Use this template, hero and feature pages link to. Its own module, `@livesites/templates/site/link`,
// so a page's script can spell the link without carrying the templates.
export function siteTemplateCreateHref(id: string): string {
  return `/new?template=${encodeURIComponent(id)}`;
}
