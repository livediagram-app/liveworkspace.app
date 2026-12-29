import { describe, expect, it } from 'vitest';
import { FAQ_CATEGORIES } from './faq-content';
import { APP_HUE, CONNECTED_KINDS } from './connected-kinds';
import { LANDING_FAQ, landingFaq } from './landing-faq';
import { SITE_DETAILS } from './site-details';

// docs/specs/019-marketing/marketing-site.md "Brought up to the other apps' standard": the connected kinds band, the
// site details grid and the landing FAQ.
const EM_DASH = /\u2014/;

describe('the connected kinds band', () => {
  it('lists the eight kinds the editor and the site draw, in Connect Content’s order', () => {
    expect(CONNECTED_KINDS.map((k) => k.id)).toEqual([
      'articles',
      'docs',
      'form',
      'design',
      'diagram',
      'cards',
      'deck',
      'infographic',
    ]);
  });

  it('gives each kind its app’s hue, one line and three Shows, with no em dash', () => {
    for (const k of CONNECTED_KINDS) {
      expect(APP_HUE[k.app]).toMatch(/^#[0-9a-f]{6}$/);
      expect(k.shows).toHaveLength(3);
      expect(`${k.name} ${k.line} ${k.shows.join(' ')}`).not.toMatch(EM_DASH);
    }
  });
});

describe('the site details grid', () => {
  it('has six details, each linking into the help or the Build with AI page', () => {
    expect(SITE_DETAILS).toHaveLength(6);
    for (const d of SITE_DETAILS) {
      expect(d.href).toMatch(/^\/(help\/.+\/|ai)$/);
      expect(`${d.title} ${d.line} ${d.more}`).not.toMatch(EM_DASH);
    }
  });

  it('names the free address as the publish path gives it', () => {
    const domain = SITE_DETAILS.find((d) => d.id === 'domain');
    expect(domain?.line).toContain('livesites.app/live/<name>');
  });
});

describe('the landing FAQ', () => {
  it('asks only questions /faq asks, all six, in order', () => {
    const asked = new Set(FAQ_CATEGORIES.flatMap((c) => c.items.map((i) => i.q)));
    for (const q of LANDING_FAQ) expect(asked.has(q), q).toBe(true);
    expect(landingFaq().map((i) => i.q)).toEqual([...LANDING_FAQ]);
  });
});
