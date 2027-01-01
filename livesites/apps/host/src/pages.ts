// The pages the host answers itself (docs/specs/040-publishing/hosting.md "The pages the host itself answers",
// abuse.md "Reporting a site"): small, in livesites's neutral style, never the site's theme, noindex, and no script but
// the person check's page (challenge.ts). Their one stylesheet is served at /_host/host.css so the strict CSP holds for
// them too.

import { REPORT_NOTE_MAX, REPORT_REASONS } from '@livesites/api-schema/publish';

export const HOST_CSS_PATH = '/_host/host.css';

export const HOST_CSS = `*{box-sizing:border-box}html{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f8fafc;color:#0f172a;font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}main{width:100%;max-width:520px}h1{margin:0 0 12px;font-size:28px;line-height:1.2;letter-spacing:-.01em}p{margin:0 0 12px;color:#475569}a{color:#0e7490;font-weight:600}.mark{display:inline-flex;align-items:center;gap:8px;margin-bottom:28px;color:#0f172a;text-decoration:none;font-weight:700}.mark svg{width:22px;height:22px}form{display:grid;gap:16px;margin-top:20px}fieldset{margin:0;padding:0;border:0;display:grid;gap:8px}legend{font-weight:600;margin-bottom:8px}label{display:flex;gap:10px;align-items:center}.field{display:grid;gap:6px;font-weight:600}input[type=email],input[type=text],textarea{width:100%;font:inherit;font-weight:400;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:inherit}textarea{min-height:110px;resize:vertical}input[type=radio]{width:18px;height:18px;accent-color:#0e7490}button{justify-self:start;min-height:44px;padding:0 20px;border:0;border-radius:10px;background:#0e7490;color:#fff;font:inherit;font-weight:600;cursor:pointer}button:focus-visible,input:focus-visible,textarea:focus-visible,a:focus-visible{outline:3px solid #22d3ee;outline-offset:2px}.small{font-size:14px}.ls-challenge{min-height:65px}h1:focus{outline:none}button:disabled{background:#e2e8f0;color:#64748b;cursor:default}.row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px;margin:0}.back{display:inline-flex;align-items:center;min-height:44px}.wrote{margin:28px 0 20px;padding:20px;border:1px solid #cbd5e1;border-radius:14px;background:#fff}.wrote h2{margin:0 0 16px;font-size:18px;line-height:1.3}.wrote dl{display:grid;gap:16px;margin:0}.wrote dt{color:#475569;font-size:14px;overflow-wrap:anywhere}.wrote dd{margin:2px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}.wrote .none{color:#64748b}.field label{display:block;overflow-wrap:anywhere}.err{color:#b42318;font-size:14px;font-weight:600}[aria-invalid=true]{border-color:#b42318!important}@media (prefers-color-scheme:dark){body{background:#0b1220;color:#e2e8f0}p{color:#94a3b8}.mark{color:#e2e8f0}a{color:#22d3ee}input[type=email],input[type=text],textarea{background:#0f172a;border-color:#64748b}button:disabled{background:#1e293b;color:#94a3b8}.wrote{border-color:#334155;background:#0f172a}.wrote h2,.wrote dd{color:#e2e8f0}.wrote dt,.wrote .none{color:#94a3b8}.wrote .err,.err{color:#fca5a5}[aria-invalid=true]{border-color:#f87171!important}}`;

const MARK =
  '<svg viewBox="-135 -160 270 270" aria-hidden="true"><path d="M-130 -75L0 -150L130 -75L0 0Z" fill="#a5f3fc"/><path d="M130 -75L130 25L0 100L0 0Z" fill="#0e7490"/><path d="M-130 -75L-130 25L0 100L0 0Z" fill="#06b6d4"/></svg>';

const ESC: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]!);

/** A host page; its stylesheet at `/_host/host.css` on a site's address, or `css` (the check page's on the app's host). */
export function page(title: string, body: string, css: string = HOST_CSS_PATH): string {
  return `<!doctype html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex">\n<title>${esc(title)}</title>\n<link rel="stylesheet" href="${css}">\n</head>\n<body>\n<main>\n<a class="mark" href="https://www.livesites.app/">${MARK}livesites</a>\n${body}\n</main>\n</body>\n</html>\n`;
}

export const noSitePage = () =>
  page(
    'No Site Here',
    `<h1>There's no site at this address.</h1><p>Check the address for a typo. If it's yours, publish it from livesites.</p><p><a href="https://www.livesites.app/">Go to livesites</a></p>`,
  );

export const unpublishedPage = () =>
  page(
    "This Site Isn't Published",
    `<h1>This site isn't published at the moment.</h1><p>Its owner has taken it offline. It may be back soon.</p>`,
  );

export const unavailablePage = () =>
  page("This Site Isn't Available", `<h1>This site isn't available.</h1>`);

/** The Report page for an address: `host` its key (the hidden field the api reads), `label` what the visitor reads. */
export function reportPage(host: string, sent: boolean, label: string = host): string {
  if (sent)
    return page(
      'Thanks for Telling Us',
      `<h1>Thanks for telling us.</h1><p>We look at every report. If you left an email address and we need more, we'll be in touch.</p><p class="small"><a href="/">Back to the site</a></p>`,
    );
  const reasons = REPORT_REASONS.map(
    (r, i) =>
      `<label><input type="radio" name="reason" value="${r.id}"${i === 0 ? ' required' : ''}>${esc(r.label)}</label>`,
  ).join('');
  return page(
    'Report This Site',
    `<h1>Report this site</h1><p>Tell us what's wrong with <strong>${esc(label)}</strong>. Its owner isn't told who reported it.</p>
<form method="post" action="/.well-known/report">
<input type="hidden" name="host" value="${esc(host)}">
<fieldset><legend>What's wrong?</legend>${reasons}</fieldset>
<label class="field" for="note">More detail (optional)<textarea id="note" name="note" maxlength="${REPORT_NOTE_MAX}"></textarea></label>
<label class="field" for="email">Your email, if you'd like a reply (optional)<input id="email" type="email" name="email" autocomplete="email"></label>
<button type="submit">Send Report</button>
</form>
<p class="small">Reports are handled under livesites's <a href="https://www.liveworkspace.app/terms">terms</a>.</p>`,
  );
}
