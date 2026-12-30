// The Report This Site path (docs/specs/040-publishing/hosting.md "The Report path", abuse.md "Reporting a site"):
// every address answers /.well-known/report with the form, and its POST is forwarded to the api with the visitor's
// network, then answered with the thanks page. No script, no cookie.

import { isReportReason, REPORT_NOTE_MAX } from '@livesites/api-schema/publish';
import { postToApi } from './api';
import type { Env } from './env';

/** The largest form body the host reads. */
const MAX_FORM_BYTES = 4096;

export async function forwardReport(
  request: Request,
  env: Pick<Env, 'API' | 'API_ORIGIN'>,
  host: string,
): Promise<'sent' | 'bad'> {
  const len = Number(request.headers.get('content-length'));
  if (Number.isFinite(len) && len > MAX_FORM_BYTES) return 'bad';
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return 'bad';
  }
  const reason = form.get('reason');
  if (!isReportReason(reason)) return 'bad';
  const text = (name: string) => {
    const v = form.get(name);
    return typeof v === 'string' ? v : '';
  };
  const note = text('note').slice(0, REPORT_NOTE_MAX);
  const email = text('email').slice(0, 254);
  const ip = request.headers.get('cf-connecting-ip');
  try {
    if (!(await postToApi(env, '/api/site-reports', { host, reason, note, email }, ip)))
      console.warn('[host] report not forwarded', { reason: 'no_api' });
  } catch (err) {
    // The visitor is thanked either way: a report never reveals whether it was kept.
    console.warn('[host] report not forwarded', { reason: String(err) });
  }
  return 'sent';
}
