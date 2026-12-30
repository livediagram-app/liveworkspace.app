// How each kind of a split is drawn (liveworkspace/docs/specs/008-telemetry/telemetry.md "How people sign in"): the
// same colour and line in All Apps' Visitors & Accounts and in an app's stacks, so Email is one blue everywhere. The
// methods are told apart by hue, not by shades of the app's accent, which can't give three that read on the card and
// apart from each other. Each has a dash of its own too, so crossing lines never rely on colour alone.
// Every colour is at least 3:1 on its card, and any two read apart (split-lines.test.ts).

import { SIGN_IN_METHODS } from '@liveworkspace/auth-client/sign-in-methods';

export type KindLine = { light: string; dark: string; dash?: string };

// In the methods' order: another method in the list takes the next.
const METHOD_LINES: readonly KindLine[] = [
  { light: '#0284c7', dark: '#38bdf8' },
  { light: '#c2570c', dark: '#e07b2e', dash: '8 3' },
  { light: '#6d28d9', dark: '#9061f9', dash: '2 3' },
  { light: '#047857', dark: '#2fb380', dash: '8 3 2 3' },
];

const ALREADY_SIGNED_IN_LINE: KindLine = { light: '#334155', dark: '#cbd5e1', dash: '4 3' };
export const NOT_KNOWN_LINE: KindLine = { light: '#919191', dark: '#717784', dash: '1 4' };

/** A sign-in method's colour and line, by its token. */
export function methodLine(token: string): KindLine {
  if (token === 'AlreadySignedIn') return ALREADY_SIGNED_IN_LINE;
  const i = SIGN_IN_METHODS.findIndex((m) => m.token === token);
  return METHOD_LINES[i] ?? NOT_KNOWN_LINE;
}
