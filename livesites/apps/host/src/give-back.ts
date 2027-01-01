// A form that can't be sent on, answered at the site's own address (docs/specs/040-publishing/hosting.md "When it
// can't be sent"): the failures found before its answers are kept for the person check. What was written came with
// this very post, so it goes back in the answer and nothing is stored; Try Again posts it here again.
import { TOKEN_FIELD } from './challenge';
import type { Env } from './env';
import { failedPage } from './failed-page';
import { fieldsOf, rowsOf, type FormKind } from './fields';
import type { Failure, FormPost, Place } from './form-post';
import { HOST_CSS_PATH } from './pages';

export type Form = { kind: FormKind; target: string; action: string };

/** The failed page for a post, or its JSON to a script. */
export async function giveBack(
  env: Pick<Env, 'SITES_BUCKET'>,
  post: FormPost,
  /** What was posted, or null when it was too much to read. */
  form: URLSearchParams | null,
  site: { siteId: string; buildId: string },
  of: Form,
  place: Place,
  failure: Failure,
): Promise<Response> {
  if (post.wantsJson) return post.reply(failure);
  const errors = failure.errors ?? {};
  const fields = form ? await fieldsOf(env.SITES_BUCKET, site, of.kind, of.target) : [];
  const rows = form ? rowsOf(form, of.kind, fields, new Set(Object.keys(errors))) : [];
  const html = failedPage({
    kind: of.kind,
    code: failure.code,
    rows,
    errors,
    label: place.label,
    back: post.back,
    again: form && {
      action: of.action,
      prefix: '',
      hidden: [
        ...[...form].filter(([name]) => name !== TOKEN_FIELD && name !== '_back'),
        // The page the form is on: this post's own address is not it.
        ['_back', post.back],
      ],
    },
    kept: "livesites hasn't kept any of this.",
    css: HOST_CSS_PATH,
  });
  const headers = new Headers(post.security);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(html, { status: failure.status, headers });
}
