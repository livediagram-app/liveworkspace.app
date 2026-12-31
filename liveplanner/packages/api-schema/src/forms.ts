// The form link's wire shapes (docs/specs/030-forms/blueprints/forms.md §11): what the Form tab reads and changes
// about its link, and what a form link's page reads and sends.
import type { FormLook } from '@liveplanner/project';
import type { AnswerError, FormDefinition, PublicForm } from '@liveplanner/forms';
import type { TierOwner } from './tiers';

// A Form tab's live link, as an Editor sees it.
export type FormLink = {
  code: string;
  open: boolean;
  createdAt: number;
};

// GET / POST / PUT .../tabs/:tabId/form-link
export type FormLinkResponse = {
  // The live link; null while unpublished. `code` is only sent to someone who may edit.
  link: FormLink | null;
  // The response count: how many of its responses the plan still holds (its cards outside the Trash, its sheet's
  // rows), docs/specs/030-forms/forms.md "The response count". `received`: the last response number given, what the
  // Response Limit counts (absent from an api before Work Tracker 1912, whose `responses` was it). `unseen`: how many
  // received since this reader last looked, at most the count.
  responses: number;
  received?: number;
  unseen: number;
  // When the tab's last link was suspended after reports, while it has no live one.
  suspendedAt: number | null;
  // Whether this project may still publish (its links have not been suspended too often).
  canPublish: boolean;
  // With Pro on: the plan's owner's monthly limit of responses over every form they own, whether their month (UTC)
  // was found used (which closes the form to respondents now), and that owner. What they used is theirs alone: the
  // editor reads it from the owner's own subscription.
  month?: { limit: number; full: boolean };
  owner?: TierOwner;
};

// POST .../tabs/:tabId/form-rounds: a new round (docs/specs/030-forms/forms.md "Survey rounds"). `after`: the round the
// caller sees as the current one (1 on a form never run in rounds), so two people pressing at once start one.
export type FormRoundStart = { after: number; name?: string };
// PUT the same: a round's new name.
export type FormRoundRename = { round: number; name: string };
// Both answer the form as it now is, the round started or renamed, and the tab's revision.
export type FormRoundResponse = { form: FormDefinition; round: number; rev: number };

// The form's look (its tab's theme, finish and font, and its colour), each colour for both halves: the form page
// draws the one matching the respondent's system.
export type { FormLook };

// GET /api/forms/:code
export type PublicFormResponse =
  | { state: 'open'; form: PublicForm; look: FormLook }
  | { state: 'closed'; heading: string; message: string; look: FormLook };

// POST /api/forms/:code/responses
export type FormResponseBody = {
  answers: Record<string, unknown>;
  other?: Record<string, unknown>;
  // The hidden field: a person never fills it.
  website?: string;
  // The page's own id for this send, the same when one that got no answer is sent again: the response is then taken
  // once. Kept only as part of the card's id, or of the sheet row's note (docs/specs/015-api/api.md "Storage").
  sendId?: string;
};
export type FormResponseAccepted = { number: number };
export type FormResponseRefusal =
  | { error: 'invalid_answers'; errors: Record<string, AnswerError> }
  | { error: 'form_closed' | 'form_full' | 'form_busy' | 'form_not_found' | 'rate_limited' };

// POST /api/forms/:code/reports
export const FORM_REPORT_REASONS = ['spam', 'phishing', 'offensive', 'other'] as const;
export type FormReportReason = (typeof FORM_REPORT_REASONS)[number];
export const FORM_REPORT_REASON_LABELS: Readonly<Record<FormReportReason, string>> = {
  spam: 'Spam',
  phishing: 'Phishing or Asking for Passwords',
  offensive: 'Offensive',
  other: 'Something Else',
};
export const FORM_REPORT_NOTE_MAX = 300;
export type FormReportBody = { reason: FormReportReason; note?: string };
