// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The Organisations page (liveworkspace/docs/specs/010-site/site.md "Organisations"): its sections in order, Billing
// and its tick only with Pro on, the captures each in their own mode, only the hero's fetched with the page.

const flags = { pro: true };
vi.mock('@liveworkspace/subscription-ui/flag', () => ({ proOn: () => flags.pro }));
vi.mock('@/components/Header', () => ({ Header: () => null }));
vi.mock('@/components/Footer', () => ({ Footer: () => null }));
vi.mock('@/lib/session', () => ({ useSession: () => ({ state: 'out' }) }));
vi.mock('../../app/landing-motion.css', () => ({}));

const { default: OrganisationsPage, metadata } = await import('@/app/organisations/page');
const { Capture } = await import('./Capture');

afterEach(cleanup);

describe('the Organisations page', () => {
  it('names itself, and lays out the hero, four capabilities, six safeguards and the closing banner', () => {
    flags.pro = true;
    render(<OrganisationsPage />);
    expect(metadata.title).toBe('Organisations · liveworkspace');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Every team in your company, run from one place.',
    );
    expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-labelledby'))).toEqual([
      'teams-title',
      'people-title',
      'billing-title',
      'ai-title',
    ]);
    const safeguards = screen.getByRole('region', {
      name: 'Your company’s rules, held in every app.',
    });
    expect(within(safeguards).getAllByRole('link')).toHaveLength(6);
    expect(screen.getByText('Pro for the teams you choose')).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Bring your company’s teams together.' }),
    ).toBeTruthy();
  });

  it('leaves Billing and Pro out of a build with Pro off', () => {
    flags.pro = false;
    render(<OrganisationsPage />);
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.queryByText('Pro for the teams you choose')).toBeNull();
    expect(document.body.textContent).toContain('and set the rules once');
  });

  it('fetches only the hero’s light capture with the page', () => {
    flags.pro = true;
    const { container } = render(<OrganisationsPage />);
    const eager = [...container.querySelectorAll('img')].filter(
      (img) => img.getAttribute('loading') === 'eager',
    );
    expect(eager.map((img) => img.getAttribute('src'))).toEqual([
      '/captures/organisations/people-light.webp',
    ]);
  });
});

describe('a capture', () => {
  it('draws a window bar with its title, and one image per mode, sized', () => {
    const { container } = render(
      <Capture name="teams" title="Harbour Studio · Teams" alt="Teams" />,
    );
    expect(container.textContent).toBe('Harbour Studio · Teams');
    const imgs = [...container.querySelectorAll('img')];
    expect(
      imgs.map((img) => [img.getAttribute('src'), img.className.includes('dark:hidden')]),
    ).toEqual([
      ['/captures/organisations/teams-light.webp', true],
      ['/captures/organisations/teams-dark.webp', false],
    ]);
    expect(imgs.every((img) => img.getAttribute('loading') === 'lazy')).toBe(true);
    expect(imgs[0]!.getAttribute('width')).toBe('1400');
  });

  it('draws a dialog alone, with no bar', () => {
    const { container } = render(<Capture name="ai" alt="AI in Teams" />);
    expect(container.textContent).toBe('');
    expect(container.querySelectorAll('img')).toHaveLength(2);
  });
});
