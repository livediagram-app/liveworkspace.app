// A webhook delivery, from its first byte to its parsed payload: the refused networks first, then the size, then the
// signature on the raw bytes, and only then what it says. Anything refused is a Response; nothing of the body is
// read into a value before its signature is right.
import { readCappedBody } from '@liveworkspace/api-kit/request-body';
import { isDeliveryId } from './ids';
import { countRefusal, isTurnedAway, refusalNetwork, type RefusalEnv } from './refused-signatures';
import { WEBHOOK_BODY_MAX, type GithubApp } from './settings';
import { SIGNATURE_HEADER, signatureHex, webhookSignatureOk } from './webhook-signature';

export type SignedDelivery = { id: string; event: string | null; payload: unknown };

type Json = (body: unknown, init: ResponseInit) => Response;

function parsed(body: Uint8Array): { ok: true; value: unknown } | { ok: false } {
  try {
    return {
      ok: true,
      value: JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(body)),
    };
  } catch {
    return { ok: false };
  }
}

/** The delivery, or the answer to send: 429, 401, 413, 400, or 200 for a `ping`. The caller has checked the method. */
export async function readSignedDelivery(
  request: Request,
  env: RefusalEnv,
  app: Pick<GithubApp, 'webhookSecret'>,
  json: Json,
): Promise<SignedDelivery | Response> {
  const answer = (status: number, body: Record<string, unknown>, more?: Record<string, string>) =>
    json(body, { status, headers: { 'Cache-Control': 'no-store', ...more } });
  const limited = () => answer(429, { error: 'github_rate_limited' }, { 'Retry-After': '60' });
  // A network refused too often is turned away before its body is read or hashed; GitHub's own never is.
  const network = refusalNetwork(request);
  const now = Date.now();
  if (network !== null && isTurnedAway(network, now)) return limited();
  const refused = async (): Promise<Response> =>
    network !== null && (await countRefusal(env, network, now))
      ? limited()
      : answer(401, { error: 'github_signature_invalid' });
  const header = request.headers.get(SIGNATURE_HEADER);
  if (!signatureHex(header)) return refused();
  const tooLarge = () => answer(413, { error: 'github_too_large' });
  const declared = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > WEBHOOK_BODY_MAX) return tooLarge();
  const body = request.body
    ? await readCappedBody(request.body, WEBHOOK_BODY_MAX)
    : new Uint8Array();
  if (!body) return tooLarge();
  // Nothing of the body is read before this.
  if (!(await webhookSignatureOk(app.webhookSecret, body, header))) return refused();
  const id = request.headers.get('X-GitHub-Delivery');
  if (!isDeliveryId(id)) return answer(400, { error: 'github_delivery_invalid' });
  const payload = parsed(body);
  if (!payload.ok) return answer(400, { error: 'github_body_invalid' });
  const event = request.headers.get('X-GitHub-Event');
  if (event === 'ping') return answer(200, { ok: true });
  return { id, event, payload: payload.value };
}
