import { describe, expect, it } from 'vitest';
import {
  methodOfProvider,
  SIGN_IN_METHOD_TITLES,
  SIGN_IN_METHOD_TOKENS,
  SIGN_IN_METHODS,
  signInMethodToken,
} from './sign-in-methods';

describe('the sign-in methods', () => {
  it('knows each provider in the list, and no other', () => {
    for (const { provider, token } of SIGN_IN_METHODS)
      expect(methodOfProvider(provider)).toBe(token);
    for (const other of ['apple', '', null, undefined])
      expect(methodOfProvider(other)).toBe('Unknown');
  });

  it('passes on only a token of its own', () => {
    for (const token of SIGN_IN_METHOD_TOKENS) expect(signInMethodToken(token)).toBe(token);
    for (const other of ['ada@example.com', 'user_1', null, 3, 'google'])
      expect(signInMethodToken(other)).toBe('Unknown');
  });

  it('has a title for every token', () => {
    expect(SIGN_IN_METHOD_TOKENS.map((t) => SIGN_IN_METHOD_TITLES[t])).toEqual([
      'Email',
      'Google',
      'GitHub',
      'Already Signed In',
      'Not Known',
    ]);
  });
});
