// A brand kit's logo on a deck's title slide (docs/specs/011-theme/brand-kit.md "The logo"): an image element of its
// own, named `brand-logo-<page id>`, so applying a kit again finds and moves it, and a blank slide holding only it
// still counts as blank (docs/specs/007-editor/describe-a-document.md "In the brand kit").

/** The id prefix of a kit's logo element. */
export const BRAND_LOGO_ID_PREFIX = 'brand-logo-';

/** Whether the element is a kit's logo. */
export const isBrandLogo = (el: { id: string }): boolean => el.id.startsWith(BRAND_LOGO_ID_PREFIX);
