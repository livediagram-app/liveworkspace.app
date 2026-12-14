// A Workers AI shaped `run` that answers on a person's key instead (liveworkspace/docs/specs/003-accounts/blueprints/
// ai-keys.md "The apps' model calls"): the drafts (Describe a Plan, a Form, a Rule) already build a Workers AI request
// and read its `{ response }`, so on a key the same request goes through `callModel` and comes back in that shape,
// and every reader stays as it is. A failure throws the provider's ModelCallError, whose words hold no key.
import type { ModelEffort, ModelMessage, ModelPart, ModelRequest } from './model-request';
import { callModel } from './model-providers';
import type { KeyCaller } from './own-key';

/** The Workers AI chat request the drafts send, as far as a key's call reads it. */
export type WorkersAiAsk = {
  messages?: readonly { role: string; content: unknown }[];
  response_format?: { type: string; json_schema?: { schema?: unknown } };
  max_tokens?: number;
};

/** The least a keyed ask may write: the providers' models think before they answer, and the thinking counts. */
export const KEYED_MIN_TOKENS = 4000;

const asText = (content: unknown): string =>
  typeof content === 'string' ? content : content == null ? '' : JSON.stringify(content);

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

// A picture's `data:` URL as a part: its media type and base64 bytes. Anything else (an address to fetch) is no picture.
function pictureOf(url: unknown): ModelPart | null {
  if (typeof url !== 'string' || !url.startsWith('data:image/')) return null;
  const comma = url.indexOf(',');
  const head = url.slice(5, comma);
  if (comma < 0 || !head.endsWith(';base64')) return null;
  return { type: 'image', mediaType: head.slice(0, -';base64'.length), data: url.slice(comma + 1) };
}

/** A Workers AI message's content for a provider: a list of parts (Add from Photo's words and picture) as parts, the
 *  text and each `data:` picture kept and anything else left out; any other content as its text. */
function conversationContent(content: unknown): string | ModelPart[] {
  if (!Array.isArray(content)) return asText(content);
  const parts: ModelPart[] = [];
  for (const part of content as unknown[]) {
    if (!isObject(part)) continue;
    if (part['type'] === 'text' && typeof part['text'] === 'string')
      parts.push({ type: 'text', text: part['text'] });
    else if (part['type'] === 'image_url' && isObject(part['image_url'])) {
      const picture = pictureOf(part['image_url']['url']);
      if (picture) parts.push(picture);
    }
  }
  return parts;
}

/** The Workers AI request as a provider-neutral one: its system messages are the instructions, a JSON schema is
 *  said in words after them (the providers' own JSON modes differ), the rest is the conversation, a picture in it
 *  carried as a picture. */
export function keyedRequest(ask: WorkersAiAsk, effort: ModelEffort = 'low'): ModelRequest {
  const messages = ask.messages ?? [];
  const system = messages
    .filter((m) => m.role === 'system')
    .map((m) => asText(m.content))
    .join('\n\n');
  const schema = ask.response_format?.json_schema?.schema;
  const form =
    schema !== undefined
      ? `\n\nReply with one JSON object only, no prose and no code fence, matching this JSON Schema:\n${JSON.stringify(schema)}`
      : ask.response_format?.type === 'json_object'
        ? '\n\nReply with one JSON object only, no prose and no code fence.'
        : '';
  const conversation: ModelMessage[] = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: conversationContent(m.content),
    }));
  return {
    system: system + form,
    messages: conversation,
    maxTokens: Math.max(KEYED_MIN_TOKENS, (ask.max_tokens ?? 0) * 2),
    effort,
  };
}

/** The `run` a draft asks through, on `caller`'s key: the model it names is the binding's and is not used. */
export function keyedRunner(caller: KeyCaller): {
  run(model: string, input: object, options?: object): Promise<{ response: string }>;
} {
  return {
    async run(_model, input) {
      const reply = await callModel({ ...caller, request: keyedRequest(input) });
      return { response: reply.text };
    },
  };
}
