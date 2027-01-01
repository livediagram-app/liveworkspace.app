import { expect, it } from 'vitest';
import { ctaHref, ctaSourceFromSearch, ctaSurfaceOf, ctaSurfaceOfPath } from './cta-sources';

it('keeps where a press came from, beside the address’s own words', () => {
  expect(ctaHref('/new?template=mentee#a', 'Home.Hero')).toBe(
    '/new?template=mentee&via=Home.Hero#a',
  );
  expect(ctaSourceFromSearch('?via=Home.Hero')).toBe('Home.Hero');
  expect(ctaSourceFromSearch('?via=Priya')).toBeNull();
  expect(ctaSurfaceOf('Compare.Card')).toBe('Compare');
});

it('says which pages lead to a new person', () => {
  expect(ctaSurfaceOfPath('/')).toBe('Home');
  expect(ctaSurfaceOfPath('/features/reviews')).toBe('Feature');
  expect(ctaSurfaceOfPath('/features')).toBeNull();
  expect(ctaSurfaceOfPath('/alternatives/lattice')).toBe('Compare');
  expect(ctaSurfaceOfPath('/privacy')).toBeNull();
});
