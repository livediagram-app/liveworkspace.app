// The page a visitor gets when their form can't be sent (docs/specs/040-publishing/hosting.md "When it can't be
// sent"): what went wrong, everything they wrote, and Try Again where trying can help. One page for both places it is
// answered from: the site's own address, before the answers are kept (give-back.ts), and the check page's on the
// app's host, after (check.ts). It works with no script: the heading takes the focus with `autofocus`. Pure.
import type { Row } from './fields';
import { writtenDay } from './moment';
import { esc, page } from './pages';

/** Why a form wasn't sent. */
export type FailCode =
  /** Worth trying again as it is. */
  | 'failed'
  | 'refused'
  | 'unchecked'
  | 'limited'
  | 'quick'
  | 'sending'
  /** Worth trying once an answer changes. */
  | 'invalid'
  | 'large'
  /** Never, from here. */
  | 'empty'
  | 'closed'
  | 'gone'
  | 'unsure'
  | 'expired';

const AGAIN = new Set<FailCode>(['failed', 'refused', 'unchecked', 'limited', 'quick', 'sending']);
const CHANGE = new Set<FailCode>(['invalid', 'large']);

export type FailedPage = {
  kind: 'form' | 'contact';
  code: FailCode;
  /** What was written; null when this browser can't be shown it. */
  rows: readonly Row[] | null;
  /** What is wrong with an answer, by its field's name. */
  errors?: Readonly<Record<string, string>>;
  /** Answers changed on this page already, still to be kept: they stay open to change. */
  changing?: ReadonlySet<string>;
  /** The site's address in words, or null when it isn't known. */
  label: string | null;
  /** The page the form is on, or null when it isn't the site's any more. */
  back: string | null;
  /** Where Try Again posts, what it carries, and what an edited answer's name starts with. */
  again: {
    action: string;
    hidden: readonly (readonly [string, string])[];
    prefix: string;
    /** The names to carry each answer shown by, its words then it, when the post must bring them itself. */
    carry?: { label: string; value: string };
  } | null;
  /** How long what was written is kept, in words. */
  kept: string;
  css: string;
};

/** Past this many characters a one-line answer is changed in a box that shows more of it. */
const LINE_MAX = 80;

const shown = (r: Row): string =>
  r.tick ? 'Yes' : (r.day ? r.values.map(writtenDay) : r.values).join('\n');

const hiddenHtml = (name: string, value: string) =>
  `<input type="hidden" name="${esc(name)}" value="${esc(value)}">`;

function editHtml(r: Row, error: string | undefined, prefix: string, n: number): string {
  const id = `a${n}`;
  const value = r.values[0] ?? '';
  const marks = error ? ` aria-invalid="true" aria-describedby="${id}-e"` : '';
  const name = esc(`${prefix}${r.name}`);
  const why = error ? `<span class="err" id="${id}-e">${esc(error)}</span>` : '';
  const mode = r.input === 'line' || r.input === 'area' ? '' : ` inputmode="${r.input}"`;
  // A text box drops a line break straight after its tag, so one is given for it to drop.
  const control =
    r.input === 'area' || value.length > LINE_MAX
      ? `<textarea id="${id}" name="${name}" rows="6"${marks}>\n${esc(value)}</textarea>`
      : `<input id="${id}" type="text" name="${name}" value="${esc(value)}"${mode}${marks}>`;
  return `<div class="field"><label for="${id}">${esc(r.label)}</label>${control}${why}</div>`;
}

const HEADING = {
  contact: {
    lost: "Your Message Wasn't Sent",
    sending: 'Your Message Is Still Being Sent',
    unsure: 'Your Message May Have Arrived',
  },
  form: {
    lost: "Your Answers Weren't Sent",
    sending: 'Your Answers Are Still Being Sent',
    unsure: 'Your Answers May Have Arrived',
  },
} as const;

export function failedPage(p: FailedPage): string {
  const message = p.kind === 'contact';
  const it = message ? 'your message' : 'your answers';
  const site = p.label ? esc(p.label) : 'the site';
  const errors = p.errors ?? {};
  const changing = p.changing ?? new Set<string>();
  const rows = p.rows ?? [];
  const wrong = rows.filter((r) => errors[r.name] !== undefined);
  // An answer is changed here only when every one that needs it can be: Try Again with one still wrong fails again.
  const canChange =
    !!p.again && CHANGE.has(p.code) && wrong.length > 0 && wrong.every((r) => r.input !== null);
  const again = p.again && (AGAIN.has(p.code) || canChange) ? p.again : null;
  const edited = again
    ? rows.filter(
        (r) => r.input !== null && ((canChange && errors[r.name]) || changing.has(r.name)),
      )
    : [];
  const still = rows.filter((r) => !edited.includes(r));

  const why: Record<FailCode, string> = {
    failed: `Something went wrong and ${it} didn't reach ${site}. Wait a moment, then try again.`,
    refused: `We couldn't check that a person sent ${message ? 'it' : 'them'}. Try again.`,
    unchecked: `The check that you're a person didn't finish. Try again, and wait for it before you press Send.`,
    limited: 'Too many people are sending at once. Wait a minute, then try again.',
    quick: 'That was quick. Wait a moment, then try again.',
    sending: `${site} hasn't answered yet. Wait a minute, then try again: it won't be sent twice.`,
    invalid: canChange
      ? `${edited.length > 1 ? 'Some answers need' : 'One answer needs'} another look. Change ${edited.length > 1 ? 'them' : 'it'} here, then try again.`
      : 'Some answers need another look. Go back to the page to change them.',
    large: canChange
      ? `${message ? "It's" : "They're"} too long to send. Make ${message ? 'it' : 'them'} shorter, then try again.`
      : `${message ? "It's" : "They're"} too long to send. Go back to the page and send less.`,
    empty: 'Nothing was written. Go back to the page and write something first.',
    closed: `${site} isn't taking ${message ? 'messages' : 'answers'} from this form right now.`,
    gone: "This form isn't on the site any more.",
    unsure: `We can't tell whether ${message ? 'it' : 'they'} reached ${site}, so we won't send ${message ? 'it' : 'them'} twice. If you don't hear back, get in touch another way.`,
    expired: `This page was open for too long. Copy ${message ? 'what you wrote' : 'your answers'}, then go back to the page and send again.`,
  };
  const where = !p.rows
    ? again
      ? `What you wrote is still kept, ready to send again.`
      : `This browser blocks the cookie we need to show what you wrote. Its Back button may bring it back.`
    : !still.length
      ? ''
      : again
        ? 'Everything you wrote is still here.'
        : p.code === 'expired'
          ? ''
          : 'Everything you wrote is below, so you can copy it.';

  const replaced = new Set(edited.map((r) => `${again?.prefix}${r.name}`));
  const hidden = (again?.hidden ?? [])
    .filter(([name]) => !replaced.has(name))
    .map(([name, value]) => hiddenHtml(name, value))
    .join('');
  const carry = again?.carry;
  const carried = carry
    ? still
        .filter((r) => r.values.length)
        .map((r) => hiddenHtml(carry.label, r.label) + hiddenHtml(carry.value, shown(r)))
        .join('')
    : '';
  const backLink = p.back ? `<a class="back" href="${esc(p.back)}">Back to the page</a>` : '';
  const actions = again
    ? `<form method="post" action="${esc(again.action)}">${hidden}${carried}${edited
        .map(
          (r, i) =>
            (carry ? hiddenHtml(carry.label, r.label) : '') +
            editHtml(r, errors[r.name], again.prefix, i + 1),
        )
        .join('')}<div class="row"><button type="submit">Try Again</button>${backLink}</div></form>`
    : backLink && `<p class="row">${backLink}</p>`;
  const heading = HEADING[p.kind][p.code === 'sending' || p.code === 'unsure' ? p.code : 'lost'];
  const wrote = still.length
    ? `<section class="wrote" aria-labelledby="wrote"><h2 id="wrote">What You Wrote</h2><dl>${still
        .map((r) => {
          const error = errors[r.name];
          const value = r.values.length
            ? `<dd>${esc(shown(r))}</dd>`
            : '<dd class="none">No answer</dd>';
          return `<div><dt>${esc(r.label)}</dt>${value}${error ? `<dd class="err">${esc(error)}</dd>` : ''}</div>`;
        })
        .join('')}</dl></section>`
    : '';
  return page(
    heading,
    `<h1 tabindex="-1" autofocus>${heading}</h1><p>${why[p.code]}${where ? ` ${where}` : ''}</p>
${actions}${wrote}
<p class="small">${esc(p.kept)}</p>`,
    p.css,
  );
}
