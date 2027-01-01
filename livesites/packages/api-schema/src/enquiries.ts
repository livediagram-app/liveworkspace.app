// Enquiries on the wire (docs/specs/040-publishing/enquiries.md; blueprint enquiries.md "Doors"): what a visitor sent
// through a Contact form, as the people who can edit the whole site read it, and where each form's answers go.

export const ENQUIRY_SENT_KEPT_DAYS = 30;
export const ENQUIRY_UNSENT_KEPT_DAYS = 90;
/** How many a site keeps, and how large one may be. */
export const ENQUIRIES_MAX = 5_000;
export const ENQUIRY_BYTES_MAX = 96 * 1024;
/** Rows a page of the list holds, and the most one request sends on. */
export const ENQUIRIES_PAGE = 50;
export const ENQUIRIES_SEND_MAX = 25;
export const ENQUIRY_SEARCH_MAX = 200;

/** One answer, its question worded as it was then. */
export type EnquiryAnswer = { id: string; label: string; kind: string; value: string };

/** `new`: kept, with no result yet. */
export type EnquiryState = 'new' | 'unsent' | 'sent';

/** Why one was not sent, or not everywhere. `waiting`: a rule holds it for later. */
export type EnquiryReason =
  | 'no_rule'
  | 'off'
  | 'paused'
  | 'access'
  | 'month'
  | 'limit'
  | 'no_match'
  | 'failed'
  | 'unsure'
  | 'waiting';

export const ENQUIRY_REASON_WORDS: Readonly<Record<EnquiryReason, string>> = {
  no_rule: 'This form’s answers aren’t sent to anyone.',
  off: 'The form’s rule is off.',
  paused: 'The form’s rule is paused.',
  access: 'The form’s rule is paused: whoever made it can’t edit this site now.',
  month: 'This month’s automation runs are used.',
  limit: 'Today’s limit is reached. It goes by itself tomorrow.',
  no_match: 'No rule sent this answer anywhere.',
  failed: 'It couldn’t be sent everywhere.',
  unsure: 'It may have been sent: nobody can say, so it isn’t sent again by itself.',
  waiting: 'A rule is holding it, and goes on later.',
};

export type EnquiryPlaceState = 'sending' | 'sent' | 'failed' | 'limit' | 'month' | 'unsure';
/** One place it was sent to, or meant to be. `reason`: in the step's own words. */
export type EnquiryPlace = {
  key: string;
  label: string;
  state: EnquiryPlaceState;
  reason?: string;
  at: number;
};

export type EnquiryRow = {
  id: string;
  /** Its form's section, and the page that form was on. */
  section: string;
  page: string;
  at: number;
  /** Who wrote, by their name, else their address, else the first thing they said. */
  who: string;
  email: string | null;
  /** How it starts. */
  start: string;
  state: EnquiryState;
  reason: EnquiryReason | null;
  repliedAt: number | null;
  /** When it is deleted by itself. */
  deleteAfter: number;
};
export type Enquiry = EnquiryRow & { answers: EnquiryAnswer[]; places: EnquiryPlace[] };

export type EnquiryFilter = 'all' | 'unsent' | 'unreplied';
export const ENQUIRY_FILTERS: readonly EnquiryFilter[] = ['all', 'unsent', 'unreplied'];

export type EnquiriesAnswer = {
  rows: EnquiryRow[];
  /** What to ask for the next page with, or null at the end. */
  next: string | null;
  counts: { all: number; unsent: number; unreplied: number };
  /** The forms that have any, for the picker. */
  forms: { section: string; page: string }[];
};

/** One of a form's places, as Send On offers it. */
export type FormPlace = { key: string; label: string; kind: string };

export type FormState = {
  section: string;
  page: string;
  /** The rule made for it, whatever has become of it since. */
  rule: string | null;
  /** Its place was a setting before, and nobody has closed the notice that says so. */
  moved: boolean;
  /** Where Send On offers to send them: the form's rules' places, or the owner's email with none. */
  places: FormPlace[];
  /** A rule that is on sends them somewhere as they come. */
  sends: boolean;
  unsent: number;
  total: number;
  /** Its rule's author can't edit the plan it sends to now, by plan id. */
  unreached?: string[];
};

export type FormsAnswer = {
  forms: FormState[];
  /** The owner's own address, for the owner alone. */
  ownerEmail: string | null;
};

/** `ids`: those; else every one not sent (`form`: of that form). `places`: by key; absent, each form's own. */
export type SendOnRequest = { ids?: string[]; form?: string; places?: string[] };
export type SendOnAnswer = {
  sent: number;
  /** Still not sent, each with why. */
  failed: { id: string; reason: string }[];
  /** How many more wait for the next request. */
  left: number;
};

export const ENQUIRIES_ERRORS = [
  'enquiries_need_editor',
  'enquiry_not_found',
  'enquiries_invalid',
  'enquiries_unavailable',
] as const;
export type EnquiriesError = (typeof ENQUIRIES_ERRORS)[number];
export type EnquiriesRefusal = { error: EnquiriesError; message?: string };
