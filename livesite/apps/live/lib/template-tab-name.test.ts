import { describe, expect, it } from 'vitest';
import { templateTabName } from './template-tab-name';

describe('the name a template gives its tab', () => {
  it('is the template’s title', () => {
    expect(templateTabName('wireframe-website')).toBe('Product Site');
    expect(templateTabName('wireframe-portfolio')).toBe('Portfolio');
  });

  it('is none for a blank template', () => {
    expect(templateTabName('blank')).toBeNull();
    expect(templateTabName('blank-wireframe-phone')).toBeNull();
  });
});
