// Enquiries' calls (docs/specs/040-publishing/blueprints/enquiries.md "Doors"), made as the signed-in person. A refusal
// rejects with an EnquiriesError whose message is fit to show.
import type {
  EnquiriesAnswer,
  Enquiry,
  EnquiryFilter,
  FormsAnswer,
  SendOnAnswer,
  SendOnRequest,
} from '@livesites/api-schema/enquiries';
import { API_BASE, apiFetch, apiHeaders } from '@/lib/api/core';
import type { PublishWho } from '../publish/publish-client';

/** Whose site, and who is asking. */
export type EnquiriesWho = PublishWho & { siteId: string };

export const ENQUIRIES_FAILED = 'Couldn’t reach livesites. Check your connection and try again.';

export class EnquiriesError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'EnquiriesError';
    this.code = code;
  }
}

type Init = { method?: string; body?: unknown; signal?: AbortSignal };

async function ask(who: EnquiriesWho, path: string, init: Init = {}): Promise<Response> {
  const sent = init.body !== undefined;
  let res: Response;
  try {
    res = await apiFetch(`${API_BASE}/sites/${encodeURIComponent(who.siteId)}/enquiries${path}`, {
      method: init.method ?? 'GET',
      headers: await apiHeaders(who.ownerId, {
        share: who.shareCode,
        ...(sent ? { body: true } : {}),
      }),
      ...(sent ? { body: JSON.stringify(init.body) } : {}),
      ...(init.signal ? { signal: init.signal } : {}),
    });
  } catch (err) {
    if (init.signal?.aborted) throw err;
    throw new EnquiriesError('offline', ENQUIRIES_FAILED);
  }
  if (res.ok) return res;
  const body = (await res.json().catch(() => null)) as {
    error?: unknown;
    message?: unknown;
  } | null;
  throw new EnquiriesError(
    typeof body?.error === 'string' ? body.error : 'failed',
    typeof body?.message === 'string' && body.message ? body.message : ENQUIRIES_FAILED,
  );
}
const read = async <T>(who: EnquiriesWho, path: string, init?: Init): Promise<T> =>
  (await (await ask(who, path, init)).json()) as T;
const id = (v: string) => `/${encodeURIComponent(v)}`;

export type EnquiriesQuery = {
  filter: EnquiryFilter;
  form?: string | undefined;
  q?: string | undefined;
  before?: string | undefined;
};

export const enquiriesApi = {
  list: (who: EnquiriesWho, query: EnquiriesQuery, signal?: AbortSignal) => {
    const p = new URLSearchParams({ filter: query.filter });
    if (query.form) p.set('form', query.form);
    if (query.q?.trim()) p.set('q', query.q.trim());
    if (query.before) p.set('before', query.before);
    return read<EnquiriesAnswer>(who, `?${p.toString()}`, signal ? { signal } : {});
  },
  one: (who: EnquiriesWho, enquiry: string, signal?: AbortSignal) =>
    read<Enquiry>(who, id(enquiry), signal ? { signal } : {}),
  replied: (who: EnquiriesWho, enquiry: string, replied: boolean) =>
    read<Enquiry>(who, id(enquiry), { method: 'PUT', body: { replied } }),
  remove: async (who: EnquiriesWho, enquiry: string): Promise<void> => {
    await ask(who, id(enquiry), { method: 'DELETE' });
  },
  sendOn: (who: EnquiriesWho, body: SendOnRequest) =>
    read<SendOnAnswer>(who, '/send', { method: 'POST', body }),
  csv: async (who: EnquiriesWho): Promise<Blob> => (await ask(who, '/csv')).blob(),
  /** Every form's rule, places and waiting count; `form`: one that may not be saved yet, which gets its rule now. */
  forms: (who: EnquiriesWho, form?: string) =>
    read<FormsAnswer>(who, `/forms${form ? `?form=${encodeURIComponent(form)}` : ''}`),
  seen: async (who: EnquiriesWho, form: string): Promise<void> => {
    await ask(who, '/forms/seen', { method: 'POST', body: { form } });
  },
};
