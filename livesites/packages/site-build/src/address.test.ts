import { describe, expect, it } from 'vitest';
import { nameFrom, suggestName, validateName } from './address';
import { lookalikeBrand } from './checks/lookalike';

describe('addresses', () => {
  it('suggests a name from the site name', () => {
    expect(nameFrom('Harbour & Hearth')).toBe('harbour-and-hearth');
    expect(nameFrom('Café Ölberg')).toBe('cafe-olberg');
    expect(nameFrom('A')).toBe('a-site');
    expect(nameFrom('!!!')).toBe('my-site');
    expect(suggestName('Northwind', (n) => n === 'northwind' || n === 'northwind-2')).toBe(
      'northwind-3',
    );
    expect(suggestName('www', () => false)).toBe('my-site');
  });

  it('refuses names that break the rules, each with its reason', () => {
    expect(validateName('ab')).toBe('length');
    expect(validateName('a'.repeat(64))).toBe('length');
    expect(validateName('Upper')).toBe('characters');
    expect(validateName('under_score')).toBe('characters');
    expect(validateName('-edge')).toBe('edges');
    expect(validateName('xn--abc')).toBe('punycode');
    expect(validateName('www')).toBe('reserved');
    expect(validateName('sites')).toBe('reserved');
    expect(validateName('paypal-login')).toBe('brand');
    expect(validateName('harbour-and-hearth')).toBeNull();
  });

  it('reads digits as letters and needs bait beside a brand', () => {
    expect(lookalikeBrand('paypa1-verify')).toBe('paypal');
    expect(lookalikeBrand('g00gle-signin')).toBe('google');
    expect(lookalikeBrand('apple')).toBe('apple');
    expect(lookalikeBrand('apple-orchard-bakery')).toBeNull();
    expect(lookalikeBrand('metal-works')).toBeNull();
    expect(lookalikeBrand('groups-support')).toBeNull();
    expect(lookalikeBrand('ups-tracking-update')).toBe('ups');
  });
});
