// @vitest-environment jsdom
// The closing band every landing, feature and template page ends on (each product's marketing-site.md "Closing CTA").
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ClosingCta, type ClosingBrand, type ClosingTone } from './ClosingCta';

const brand = (tone: ClosingTone): ClosingBrand => ({
  tone,
  eyebrow: 'Ready when you are',
  checks: ['Free for everyone', 'Open source', 'Works offline'],
});

const renderBand = (tone: ClosingTone, art?: React.ReactNode) =>
  render(
    <ClosingCta
      id="get-started"
      titleId="get-started-title"
      brand={brand(tone)}
      title="Your next idea is one click away"
      lead="Nothing to install."
      primary={{ href: '/new?via=Home.Closing', label: 'Start drawing' }}
      secondary={{ href: '/#templates', label: 'Browse templates' }}
      art={art}
    />,
  );

describe('ClosingCta', () => {
  it('is the landing pages’ one centred column when it has no picture', () => {
    renderBand('sky');
    const band = screen.getByRole('region', { name: 'Your next idea is one click away' });
    expect(band.id).toBe('get-started');
    expect(band.className).toContain('bg-[#0b1026]');
    expect(
      within(band)
        .getAllByRole('link')
        .map((a) => [a.textContent, a.getAttribute('href')]),
    ).toEqual([
      ['Start drawing', '/new?via=Home.Closing'],
      ['Browse templates', '/#templates'],
    ]);
    expect(band.querySelector('.text-center')).toBeTruthy();
    expect(within(band).getByRole('list').className).toMatch(/(^| )flex( |$)/);
    expect(band.querySelector('[class*="lg:grid-cols"]')).toBeNull();
  });

  it('stacks its two buttons full width on a phone, side by side from sm', () => {
    renderBand('sky');
    const links = screen.getAllByRole('link');
    const row = links[0]!.parentElement!;
    expect(row.className).toContain('flex-col');
    expect(row.className).toContain('sm:flex-row');
    expect(row.className).toContain('sm:justify-center');
    for (const a of links) expect(a.className).toContain('justify-center');
  });

  it('splits around the picture, which leads on a phone, and drops the checks there', () => {
    renderBand('violet', <span data-testid="art" />);
    const band = screen.getByRole('region', { name: 'Your next idea is one click away' });
    const art = within(band).getByTestId('art').closest('[aria-hidden]')!;
    expect(art.className).toContain('-order-1');
    expect(art.className).toContain('lg:order-none');
    expect(within(band).getByRole('list').className).toContain('hidden sm:flex');
    expect(band.querySelector('[class*="lg:grid-cols"]')).toBeTruthy();
    expect(band.innerHTML).toContain('lg:left-[72%]');
  });

  it.each([
    ['sky', 'rgb(37_99_235', 'text-sky-300'],
    ['violet', 'rgb(124_58_237', 'text-violet-300'],
    ['amber', 'rgb(217_119_6', 'text-amber-300'],
    ['rose', 'rgb(225_29_72', 'text-rose-300'],
    ['cyan', 'rgb(8_145_178', 'text-cyan-300'],
    ['emerald', 'rgb(16_185_129', 'text-emerald-300'],
    ['lime', 'rgb(101_163_13', 'text-brand-300'],
    ['gold', 'rgb(202_138_4', 'text-[#fde047]'],
  ] as const)('lights the %s band in its own colour', (tone, glow, eyebrow) => {
    renderBand(tone);
    const band = screen.getAllByRole('region').at(-1)!;
    expect(band.innerHTML).toContain(glow);
    expect(within(band).getByText('Ready when you are').className).toContain(eyebrow);
  });
});
