import { describe, expect, it } from 'vitest';
import { normaliseHostname, recordNameOf, validateCustomDomain } from './domain';

const OURS = ['livesites.app', 'liveworkspace.app'];

describe('custom domains', () => {
  it('normalises what a person types', () => {
    expect(normaliseHostname(' https://WWW.Example.com/about ')).toBe('www.example.com');
    expect(normaliseHostname('www.example.com.')).toBe('www.example.com');
    expect(normaliseHostname('www.café.fr')).toBe('www.xn--caf-dma.fr');
  });

  it('refuses apexes, our own domains and nonsense', () => {
    expect(validateCustomDomain('example.com', OURS)).toBe('apex');
    expect(validateCustomDomain('example.co.uk', OURS)).toBe('apex');
    expect(validateCustomDomain('shop.example.co.uk', OURS)).toBeNull();
    expect(validateCustomDomain('www.example.com', OURS)).toBeNull();
    expect(validateCustomDomain('bakery.livesites.app', OURS)).toBe('ours');
    expect(validateCustomDomain('localhost', OURS)).toBe('format');
    expect(validateCustomDomain('bad_name.example.com', OURS)).toBe('format');
    expect(validateCustomDomain('10.0.0.1', OURS)).toBe('format');
  });

  it('names the record to add', () => {
    expect(recordNameOf('www.example.com')).toBe('www');
    expect(recordNameOf('shop.eu.example.co.uk')).toBe('shop.eu');
  });
});
