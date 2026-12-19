// Configure Form's presets (docs/specs/026-plan/configure.md "Form presets"): six forms people often make, each a mix
// of the form's own settings (width, when it closes, a response limit, its messages) and nothing else: never its
// questions, its responses or where they go. A message is set only while the form has none of its own, so nothing
// someone wrote is replaced; another preset's message, word for word, counts as none. One change, one undo step.
import type { FormDefinition } from '@liveplanner/forms';

export const FORM_PRESET_IDS = [
  'survey',
  'request',
  'sign-up',
  'rsvp',
  'poll',
  'feedback',
] as const;
export type FormPresetId = (typeof FORM_PRESET_IDS)[number];

type Shape = {
  title: string;
  detail: string;
  wide: boolean;
  // Closes this many days from now, at 17:00 in the person's own time; absent, never.
  closesInDays?: number;
  limit?: number;
  confirmation: string;
  closedMessage?: string;
};

const SHAPES: Record<FormPresetId, Shape> = {
  survey: {
    title: 'Survey',
    detail: 'Narrow and easy to read, open until you close it.',
    wide: false,
    confirmation: 'Thanks for taking part. Your answers are in.',
  },
  request: {
    title: 'Request Form',
    detail: 'Wide, with room for long answers and pictures, always open.',
    wide: true,
    confirmation: 'Thanks, your request is in. We will be in touch.',
  },
  'sign-up': {
    title: 'Sign-Up Sheet',
    detail: 'Closes at 50 responses and says the places have gone.',
    wide: false,
    limit: 50,
    confirmation: 'You are signed up. See you there.',
    closedMessage: 'Sorry, every place has gone.',
  },
  rsvp: {
    title: 'Event RSVP',
    detail: 'Closes in two weeks, at 5 pm, and says RSVPs have closed.',
    wide: false,
    closesInDays: 14,
    confirmation: 'Thanks for letting us know.',
    closedMessage: 'RSVPs have closed.',
  },
  poll: {
    title: 'Quick Poll',
    detail: 'Narrow, closes in a week, a short thank-you.',
    wide: false,
    closesInDays: 7,
    confirmation: 'Thanks for voting.',
    closedMessage: 'This poll has closed.',
  },
  feedback: {
    title: 'Feedback',
    detail: 'Wide for longer answers, always open, a warm thank-you.',
    wide: true,
    confirmation: 'Thank you for the feedback. Every word is read.',
  },
};

export interface FormPreset {
  id: FormPresetId;
  title: string;
  detail: string;
  // Whether the form is set up this way now: its width, limit, whether it closes and its confirmation.
  active: boolean;
  // The patch that sets it up so, for patchForm.
  patch: Partial<Omit<FormDefinition, 'v' | 'sections'>>;
}

// `days` from `now`, at 17:00 in the person's own time.
function closingAt(now: number, days: number): number {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  d.setHours(17, 0, 0, 0);
  return d.getTime();
}

// Every preset's own messages: a form holding one of these has none someone wrote, so a preset may replace it.
const PRESET_CONFIRMATIONS = new Set(Object.values(SHAPES).map((s) => s.confirmation));
const PRESET_CLOSED_MESSAGES = new Set(
  Object.values(SHAPES).flatMap((s) => (s.closedMessage ? [s.closedMessage] : [])),
);

export function formPresets(form: FormDefinition, now: number): FormPreset[] {
  const ownConfirmation = !!form.confirmation && !PRESET_CONFIRMATIONS.has(form.confirmation);
  const ownClosedMessage = !!form.closedMessage && !PRESET_CLOSED_MESSAGES.has(form.closedMessage);
  return FORM_PRESET_IDS.map((id) => {
    const s = SHAPES[id];
    const closes = s.closesInDays !== undefined;
    return {
      id,
      title: s.title,
      detail: s.detail,
      active:
        (form.width === 'wide') === s.wide &&
        form.limit === s.limit &&
        (form.closesAt !== undefined) === closes &&
        form.confirmation === s.confirmation,
      patch: {
        width: s.wide ? 'wide' : undefined,
        limit: s.limit,
        closesAt: closes ? closingAt(now, s.closesInDays!) : undefined,
        ...(ownConfirmation ? {} : { confirmation: s.confirmation }),
        // A preset with no closed message of its own clears another preset's.
        ...(ownClosedMessage ? {} : { closedMessage: s.closedMessage }),
      },
    };
  });
}
