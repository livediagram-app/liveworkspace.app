import { describe, expect, it } from 'vitest';
import { partInView, type Seen } from './current-part';

const seen = (part: Seen['part'], ratio: number, height = ratio * 300): Seen => ({
  part,
  ratio,
  height,
});

describe('the part in view', () => {
  it('is the first card mostly showing', () =>
    expect(partInView([seen('publishing', 0.2), seen('needs', 1), seen('visits', 1)], null)).toBe(
      'needs',
    ));
  it('stays the one jumped to while it mostly shows, beside or below another', () => {
    const both = [seen('visits', 1), seen('from', 1)];
    expect(partInView(both, 'from')).toBe('from');
    expect(partInView([seen('visits', 1), seen('from', 0.1)], 'from')).toBe('visits');
  });
  it('is the one showing most when none mostly does', () =>
    expect(partInView([seen('needs', 0.3, 60), seen('pages', 0.4, 400)], null)).toBe('pages'));
  it('is none with nothing showing', () => expect(partInView([], null)).toBeNull());
});
