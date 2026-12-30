import { describe, expect, it } from 'vitest';
import { normaliseUrl } from './LinkField';

// site-editor.md "Right panel", Link: a website typed without its scheme gets https:// when the field is left.
describe('a typed web address', () => {
  it('gets https:// when it has no scheme, and keeps one it has', () => {
    expect(normaliseUrl(' example.com/menu ')).toBe('https://example.com/menu');
    expect(normaliseUrl('http://example.com')).toBe('http://example.com');
    expect(normaliseUrl('tel:+441234')).toBe('tel:+441234');
    expect(normaliseUrl('/menu')).toBe('/menu');
    expect(normaliseUrl('   ')).toBe('');
  });
});
