// The ids and short strings that arrive from GitHub or through it, read as untrusted.

/** A GitHub id: a positive safe integer, or undefined. */
export const githubId = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;

/** One field of a value that may be anything. */
export const field = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined;

const DELIVERY_ID_MAX = 100;

/** Whether `id` reads as an `X-GitHub-Delivery` (a GUID): 1 to 100 letters, digits and hyphens. */
export function isDeliveryId(id: string | null): id is string {
  if (!id || id.length > DELIVERY_ID_MAX) return false;
  for (let i = 0; i < id.length; i += 1) {
    const c = id.charCodeAt(i);
    const ok = (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 45;
    if (!ok) return false;
  }
  return true;
}

/** 1 to `max` of the characters base64url uses. */
export function isUrlSafe(text: string, max: number): boolean {
  if (text.length === 0 || text.length > max) return false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    const ok =
      (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 45 || c === 95;
    if (!ok) return false;
  }
  return true;
}
