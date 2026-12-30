import { describe, expect, it } from 'vitest';
import { resolvePage } from './page-named';
import type { Page } from './pages';

const page = (id: string, extra: Partial<Page> = {}): Page => ({
  id,
  orientation: 'portrait',
  ...extra,
});

describe('resolvePage', () => {
  const pages = [
    page('page-1', { name: 'Cover' }),
    page('p2'),
    page('p3', { name: 'Team-Photos' }),
  ];

  it('reads an id, a place, a place as text, then a name', () => {
    expect(resolvePage(pages, 'p2')?.id).toBe('p2');
    expect(resolvePage(pages, 3)?.id).toBe('p3');
    expect(resolvePage(pages, ' 1 ')?.id).toBe('page-1');
    expect(resolvePage(pages, 'team photos')?.id).toBe('p3');
    expect(resolvePage(pages, 'COVER')?.id).toBe('page-1');
    expect(resolvePage(pages, 'Nope')).toBeUndefined();
    expect(resolvePage(pages, 9)).toBeUndefined();
  });
});
