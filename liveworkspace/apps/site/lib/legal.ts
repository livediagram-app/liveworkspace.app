// What the legal pages share (liveworkspace/docs/specs/010-site/site.md "Privacy and terms").

// The date /privacy and /terms last changed, shown at the top of each.
export const LEGAL_UPDATED = '18 December 2026';

// Where privacy and terms questions go: livediagram's contact form, the one the apps' own policies
// pointed to. A vulnerability goes to SECURITY_ADVISORY_URL instead (@liveworkspace/sites/security).
export const CONTACT_URL = 'https://www.liveplanner.app/form/90Bgj5sY9eTpVrjhx9tTZj';

// The contact form with its Subject already "I deleted my account", for the Sorry to See You Go page
// (liveworkspace/docs/specs/010-site/site.md "Sorry to See You Go"; Work Tracker 1759): the form's pre-filled answer,
// `?q.<question id>=` (liveplanner/docs/specs/030-forms/blueprints/forms.md "Pre-filled answers").
export const CONTACT_SUBJECT_QUESTION = 'q-aeeyou';
export const CONTACT_DELETED_ACCOUNT_URL = `${CONTACT_URL}?q.${CONTACT_SUBJECT_QUESTION}=${encodeURIComponent('I deleted my account')}`;
