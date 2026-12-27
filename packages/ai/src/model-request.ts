// What Ask, the conflict check and Describe to Set Up ask of a model, before any provider's own request shape
// (liveknowledge/docs/specs/030-knowledgebase/search-and-ask.md "Providers"): the prompts, the fenced material and the reply's
// form are the same whichever provider answers. claude-request.ts and openai-request.ts write it out for each API.

export type ModelEffort = 'low' | 'medium' | 'high';
/** One part of a message: text, or a picture (livediagram's photo reader, liveplanner's Add from Photo) as its media
 *  type and base64 bytes. */
export type ModelPart =
  { type: 'text'; text: string } | { type: 'image'; mediaType: string; data: string };
export type ModelMessage = { role: 'user' | 'assistant'; content: string | ModelPart[] };

export type ModelRequest = {
  system: string;
  messages: ModelMessage[];
  /** The ceiling on what the model may write, its thinking included. */
  maxTokens: number;
  effort: ModelEffort;
};

/** The least a call on a key may write: the providers' models think before they answer, and the thinking counts. A
 *  ceiling set for built-in AI, which does not think, would end the answer before it began, and OpenAI refuses one
 *  under 16. The key's owner pays for what is written, not for the ceiling. */
export const KEYED_MIN_TOKENS = 4000;

/** Untrusted text made safe to put inside a fence: the characters that could close a tag or open one are written
 *  as entities, so no writing and no question can end its own fence or start another. */
export const fenced = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Whether any message holds a picture (built-in AI then asks its vision model). */
export const hasPicture = (messages: readonly ModelMessage[]): boolean =>
  messages.some((m) => typeof m.content !== 'string' && m.content.some((p) => p.type === 'image'));

/** A message's text alone: its parts' text joined, pictures left out (a caller that reads only the words). */
export const messageText = (content: string | readonly ModelPart[]): string =>
  typeof content === 'string'
    ? content
    : content.map((part) => (part.type === 'text' ? part.text : '')).join('\n');
