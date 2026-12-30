// Whether a provider refused a request because the key's model takes no pictures (liveworkspace/docs/specs/003-accounts/
// ai-keys.md "A key that fails says so"). Neither provider has a code for it: both answer a 400 whose message says so,
// so it is told by a fixed list of their phrases. The message is only matched here, never passed on. A picture the
// provider could not open ("Could not process image", "unsupported image") is not this: another model reads it no better.
const PHRASES = [
  'does not support image',
  "doesn't support image",
  'does not support vision',
  'does not have vision',
  'image input is not supported',
  'image inputs are not supported',
  'image_url is only supported by certain models',
  'input_image is only supported by certain models',
] as const;

/** Whether a 400's message says the model reads no pictures. */
export function refusesPictures(status: number | undefined, message: unknown): boolean {
  if (status !== 400 || typeof message !== 'string') return false;
  const said = message.toLowerCase();
  return PHRASES.some((phrase) => said.includes(phrase));
}
