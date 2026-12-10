import { describe, expect, it } from 'vitest';
import {
  cleanField,
  encodeFirstTouch,
  firstTouchFromCookies,
  parseFirstTouch,
} from './first-touch';

describe('first touch', () => {
  it('cleans each field to a short safe token', () => {
    expect(cleanField('Product Hunt!')).toBe('product-hunt-');
    expect(cleanField('<script>')).toBe('-script-');
    expect(cleanField('a'.repeat(100))).toHaveLength(64);
    expect(cleanField(null)).toBe('');
  });

  it('round-trips through its encoded form', () => {
    const touch = {
      source: 'producthunt',
      medium: 'launch',
      campaign: 'livediagram',
      ref: '',
      referrer: 'example.com',
      landing: 'share' as const,
    };
    expect(parseFirstTouch(encodeFirstTouch(touch))).toEqual(touch);
  });

  it('drops an unknown landing and refuses an overlong or empty value', () => {
    expect(parseFirstTouch('k=elsewhere&s=x')?.landing).toBe('');
    expect(parseFirstTouch(`s=${'a'.repeat(700)}`)).toBeNull();
    expect(parseFirstTouch('')).toBeNull();
    expect(parseFirstTouch('x=1')).toBeNull();
  });

  it('finds its cookie by exact name', () => {
    expect(firstTouchFromCookies('xlw_first_touch=s%3Da')).toBeNull();
    expect(firstTouchFromCookies('lw_first_touch=s%3Da')?.source).toBe('a');
  });
});
