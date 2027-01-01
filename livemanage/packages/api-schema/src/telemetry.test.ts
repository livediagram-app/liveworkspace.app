import { describe, expect, it } from 'vitest';
import { SERVER_EMITTED_EVENT_PAIRS } from '@liveworkspace/api-schema/server-emitted-events';
import { ctaHref, ctaSourceFromSearch, isCtaSource } from './cta-sources';
import { apiRouteLabel } from './errors';
import { isValidPageViewPath, pageViewApp, pageViewPath } from './page-views';
import { isValidTelemetryEvent, TELEMETRY_ACTIONS, TELEMETRY_CATEGORIES } from './telemetry';

const ID = '3f2a9c1e-1111-4222-8333-444455556666';

describe('what telemetry can say', () => {
  it('takes the words on the list', () => {
    expect(
      isValidTelemetryEvent({ category: 'Record', action: 'Added', type: 'Performance' }),
    ).toBe(true);
    expect(isValidTelemetryEvent({ category: 'Page', action: 'View', type: '/person' })).toBe(true);
    expect(isValidTelemetryEvent({ category: 'Cta', action: 'Opened', type: 'Home.Hero' })).toBe(
      true,
    );
    expect(
      isValidTelemetryEvent({
        category: 'Timing',
        action: 'Measured',
        type: 'Lcp.Live.Under500ms',
      }),
    ).toBe(true);
  });
  it('refuses anything about a person', () => {
    // A type is only ever a word the app defines, so none of these is on a list anywhere.
    for (const type of [
      'Priya Nair',
      'priya@example.com',
      ID,
      'Good',
      'Bad',
      'Tough',
      'Great',
      'Rating4',
      '4',
    ])
      for (const category of ['Record', 'Person', 'Review', 'Reminder', 'Action'])
        expect(
          isValidTelemetryEvent({ category, action: 'Added', type }),
          `${category} ${type}`,
        ).toBe(false);
    expect(isValidTelemetryEvent({ category: 'Mood', action: 'Added' })).toBe(false);
    expect(isValidTelemetryEvent({ category: 'Record', action: 'Felt' })).toBe(false);
    expect(
      isValidTelemetryEvent({ category: 'Page', action: 'View', type: '/person/Priya Nair' }),
    ).toBe(false);
    expect(isValidTelemetryEvent(null)).toBe(false);
  });
  it('covers every event a server sends', () => {
    for (const pair of SERVER_EMITTED_EVENT_PAIRS) {
      const [category, action] = pair.split('·');
      expect(TELEMETRY_CATEGORIES).toContain(category);
      expect(TELEMETRY_ACTIONS).toContain(action);
    }
  });
});

describe('page views', () => {
  it('count every person as one page', () => {
    expect(pageViewPath(`/person/${ID}`)).toBe('/person');
    expect(pageViewPath('/person/Priya-Nair')).toBe('/person');
    expect(pageViewPath('/person/shared')).toBe('/person');
  });
  it('drop an id, and lose a path they cannot say safely', () => {
    expect(pageViewPath('/')).toBe('/');
    expect(pageViewPath('/help/start/index.html')).toBe('/help/start');
    expect(pageViewPath('/features/timeline.html')).toBe('/features/timeline');
    expect(pageViewPath(`/x/${ID}/y`)).toBe('/x');
    expect(pageViewPath(`/${ID}`)).toBeNull();
    expect(pageViewPath('/a b')).toBeNull();
    expect(pageViewPath('/%')).toBeNull();
    expect(pageViewPath('/a/b/c/d/e/f/g')).toBeNull();
    expect(
      pageViewPath(`/${Array.from({ length: 5 }, () => 'a'.repeat(50)).join('/')}`),
    ).toBeNull();
    expect(isValidPageViewPath('/A')).toBe(false);
  });
  it('know which app served them', () => {
    expect(pageViewApp('/')).toBe('Marketing');
    expect(pageViewApp('/person')).toBe('Live');
    expect(pageViewApp('/help/start')).toBe('Help');
  });
});

describe('where a new person came from', () => {
  it('travels in the link', () => {
    expect(ctaHref('/new', 'Home.Hero')).toBe('/new?via=Home.Hero');
    expect(ctaHref('/new?template=x#top', 'Help.Header')).toBe(
      '/new?template=x&via=Help.Header#top',
    );
    expect(ctaSourceFromSearch('?via=Home.Hero')).toBe('Home.Hero');
    expect(ctaSourceFromSearch('?via=Priya')).toBeNull();
    expect(isCtaSource(4)).toBe(false);
  });
});

describe('a failed route', () => {
  it('is named by its words, never an id', () => {
    const label = apiRouteLabel('PUT', `https://x/api/persons/${ID}/records/${ID}`);
    expect(label).toContain('Records');
    expect(label).not.toContain('3f2a');
  });
});
