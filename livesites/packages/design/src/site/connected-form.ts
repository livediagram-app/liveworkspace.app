// A Form section (docs/specs/050-connected-content/connected-content.md "Forms"): a liveplanner form's questions as
// the site's own form, posted to the site's address (`/_form/<code>`), which the host passes on to liveplanner. Each
// question has a visible label, its help, "Required" in words, and the input its type asks for. A hidden honeypot
// (`website`) and a stamp (`_ts`) its small script fills catch the simplest spam. Sent and failed messages show
// with no script, by their anchors (`#form-sent-<id>`), and the script shows them in place.
import type { ConnectedForm, ConnectedFormField } from '@liveworkspace/connected-content';
import {
  FORM_PARAGRAPH_MAX,
  FORM_SHORT_ANSWER_MAX,
} from '@liveworkspace/model-core/form-answer-limits';
import type { ConnectedCtx } from './connected-html';
import { escapeHtml, safeHref } from './render-html';
import type { SectionSource } from './types';

const INPUT_TYPE: Partial<Record<ConnectedFormField['type'], string>> = {
  short: 'text',
  email: 'email',
  phone: 'tel',
  link: 'url',
  number: 'number',
  date: 'date',
  datetime: 'datetime-local',
};
const AUTOCOMPLETE: Partial<Record<ConnectedFormField['type'], string>> = {
  email: 'email',
  phone: 'tel',
  link: 'url',
};

/** A field's name in the post: its question's id, so the host hands answers on by it. */
export const fieldName = (id: string) => `q.${id}`;

function fieldHtml(f: ConnectedFormField, sid: string, ctx: ConnectedCtx): string {
  const id = `f-${sid}-${f.id}`;
  const name = escapeHtml(fieldName(f.id));
  const inert = ctx.editor ? ' tabindex="-1" disabled' : '';
  const req = f.required ? ' required' : '';
  const help = f.help ? `<span class="ls-cx-help" id="${id}-h">${escapeHtml(f.help)}</span>` : '';
  const described = f.help ? ` aria-describedby="${id}-h"` : '';
  const mark = f.required ? ' <span class="ls-cx-req">Required</span>' : '';
  const label = `<span class="ls-cx-label">${escapeHtml(f.label)}${mark}</span>`;
  switch (f.type) {
    case 'content': {
      const url = f.url ? safeHref(f.url) : null;
      const words = escapeHtml(f.text ?? '');
      return url
        ? `<p class="ls-cx-words ls-cx-wide"><a href="${escapeHtml(url)}" rel="noopener">${words}</a></p>`
        : `<p class="ls-cx-words ls-cx-wide">${words}</p>`;
    }
    case 'paragraph': {
      const ph = f.placeholder ? ` placeholder="${escapeHtml(f.placeholder)}"` : '';
      return `<div class="ls-cx-q ls-cx-wide"><label for="${id}">${label}</label>${help}<textarea id="${id}" name="${name}" rows="5" maxlength="${FORM_PARAGRAPH_MAX}"${ph}${req}${described}${inert}></textarea></div>`;
    }
    case 'single':
    case 'multi':
    case 'rating': {
      const opts =
        f.type === 'rating'
          ? Array.from({ length: f.scale ?? 5 }, (_, i) => String(i + 1))
          : (f.options ?? []);
      if (f.type === 'single' && f.dropdown) {
        const options = opts.map((o) => `<option>${escapeHtml(o)}</option>`).join('');
        return `<div class="ls-cx-q"><label for="${id}">${label}</label>${help}<select id="${id}" name="${name}"${req}${described}${inert}><option value="">Choose one</option>${options}</select></div>`;
      }
      const type = f.type === 'multi' ? 'checkbox' : 'radio';
      // One required radio makes the group required; a group of checkboxes is checked by liveplanner.
      const groupReq = type === 'radio' ? req : '';
      const items = opts
        .map(
          (o, i) =>
            `<label class="ls-cx-opt"><input type="${type}" name="${name}" value="${escapeHtml(o)}"${i === 0 ? groupReq : ''}${inert}><span>${escapeHtml(o)}</span></label>`,
        )
        .join('');
      const ends =
        f.type === 'rating' && (f.lowLabel || f.highLabel)
          ? `<span class="ls-cx-ends"><span>${escapeHtml(f.lowLabel ?? '')}</span><span>${escapeHtml(f.highLabel ?? '')}</span></span>`
          : '';
      return `<fieldset class="ls-cx-q ls-cx-wide ls-cx-group${f.type === 'rating' ? ' ls-cx-rating' : ''}"${described}><legend>${label}</legend>${help}<div class="ls-cx-opts">${items}</div>${ends}</fieldset>`;
    }
    case 'checkbox':
      return `<div class="ls-cx-q ls-cx-wide"><span class="ls-cx-label" id="${id}-l">${escapeHtml(f.label)}${mark}</span>${help}<label class="ls-cx-opt"><input type="checkbox" id="${id}" name="${name}" value="true" aria-labelledby="${id}-l ${id}-c"${req}${described}${inert}><span id="${id}-c">${escapeHtml(f.checkLabel || 'Yes')}</span></label></div>`;
    default: {
      const type = INPUT_TYPE[f.type] ?? 'text';
      const ph = f.placeholder ? ` placeholder="${escapeHtml(f.placeholder)}"` : '';
      const auto = AUTOCOMPLETE[f.type] ? ` autocomplete="${AUTOCOMPLETE[f.type]}"` : '';
      const range =
        f.type === 'number'
          ? `${f.min !== undefined ? ` min="${f.min}"` : ''}${f.max !== undefined ? ` max="${f.max}"` : ''} step="${f.whole ? '1' : 'any'}" inputmode="${f.whole ? 'numeric' : 'decimal'}"`
          : f.type === 'short'
            ? ` maxlength="${FORM_SHORT_ANSWER_MAX}"`
            : '';
      return `<div class="ls-cx-q"><label for="${id}">${label}</label>${help}<input id="${id}" type="${type}" name="${name}"${ph}${auto}${range}${req}${described}${inert}></div>`;
    }
  }
}

export function formHtml(
  source: Extract<SectionSource, { kind: 'form' }>,
  form: ConnectedForm,
  ctx: ConnectedCtx,
): string {
  const sid = escapeHtml(ctx.sectionId);
  const heading = form.heading
    ? `<${ctx.h1 ? 'h1' : 'h2'} class="ls-text ls-t-h2">${escapeHtml(form.heading)}</${ctx.h1 ? 'h1' : 'h2'}>`
    : '';
  const intro = form.description
    ? `<p class="ls-cx-intro">${escapeHtml(form.description)}</p>`
    : '';
  // Its layout (connected-content.md "Layouts"): absent is Stacked.
  const wrap = `ls-cx-form-wrap ls-cx-form-${source.show ?? 'stacked'}`;
  const head = heading || intro ? `<div class="ls-cx-form-head">${heading}${intro}</div>` : '';
  if (!form.open)
    return `<div class="${wrap}">${head}<p class="ls-cx-closed" role="note">${escapeHtml(form.closedMessage || "This form isn't taking answers right now.")}</p></div>`;
  const fields = form.fields.map((f) => fieldHtml(f, sid, ctx)).join('');
  const submit = escapeHtml(source.submit || form.submit || 'Send');
  const action = ctx.editor ? '' : ` method="post" action="/_form/${escapeHtml(form.code)}"`;
  const hidden = `<input type="hidden" name="_section" value="${sid}"><input type="hidden" name="_ts" value=""><div class="ls-cx-hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>`;
  return `<div class="${wrap}">${head}<div class="ls-cx-form-main"><div class="ls-cx-sent" id="form-sent-${sid}" tabindex="-1"><p class="ls-t-lead">${escapeHtml(form.confirmation || 'Thanks, your answers were sent.')}</p></div><form class="ls-cx-form" data-form="${sid}"${action}>${hidden}${fields}<div class="ls-cx-failed" id="form-error-${sid}" role="alert"><p>Your answers couldn't be sent. Check them and try again.</p></div><button class="ls-btn ls-btn-primary" type="submit"${ctx.editor ? ' tabindex="-1"' : ''}>${submit}</button></form></div></div>`;
}
