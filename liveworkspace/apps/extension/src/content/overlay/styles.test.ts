import { describe, expect, it } from 'vitest';
import { propertyFallbacks, remToPx, shadowCss } from './styles';

describe('remToPx', () => {
  it('turns every rem into px at 16px, so the page root size cannot shrink the bar', () => {
    expect(remToPx('--spacing:.25rem;--text-sm:.875rem;width:2rem;margin:-1.5rem')).toBe(
      '--spacing:4px;--text-sm:14px;width:32px;margin:-24px',
    );
  });

  it('leaves other units and words alone', () => {
    expect(remToPx('width:12px;height:2em;--remote:1;font:inherit')).toBe(
      'width:12px;height:2em;--remote:1;font:inherit',
    );
  });
});

describe('propertyFallbacks', () => {
  it('declares each registered property with its initial value, or initial, in the lowest layer', () => {
    const css =
      '@property --tw-shadow{syntax:"*";inherits:false;initial-value:0 0 #0000}@property --tw-ring-color{syntax:"*";inherits:false}';
    expect(propertyFallbacks(css)).toBe(
      '@layer properties{:host,*,::before,::after,::backdrop{--tw-shadow:0 0 #0000;--tw-ring-color:initial}}',
    );
  });

  it('adds nothing when there are no registered properties', () => {
    expect(propertyFallbacks('.a{color:red}')).toBe('');
    expect(shadowCss('.a{width:1rem}')).toBe('\n.a{width:16px}');
  });
});
