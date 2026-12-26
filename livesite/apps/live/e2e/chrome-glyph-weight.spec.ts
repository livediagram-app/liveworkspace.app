import { expect, expectNoPageErrors, startSite, test } from './fixtures';

// The chrome's glyph weight (docs/specs/004-interface-design/iconography.md): every chrome icon draws the house stroke
// in on-screen px, whatever CSS does to its size. Read on the site editor's own controls: the site map's Add Page and
// the bottom-right Style.

test.describe('Chrome glyph weight', () => {
  for (const name of ['Add Page', 'Style'])
    test(`${name} draws the house weight in on-screen px, whatever CSS does to the size`, async ({
      page,
      pageErrors,
    }) => {
      await page.emulateMedia({ colorScheme: 'dark' });
      await startSite(page, { blank: true });
      const glyph = page
        .getByRole('button', { name, exact: true })
        .first()
        .locator('svg.lvd-glyph')
        .first();
      await expect(glyph).toHaveAttribute('stroke-width', '1.25');
      const child = glyph.locator('> *').first();
      await expect
        .poll(() => child.evaluate((el) => getComputedStyle(el).getPropertyValue('vector-effect')))
        .toBe('non-scaling-stroke');
      await expect
        .poll(() =>
          glyph.evaluate((el) => (el as SVGSVGElement).style.getPropertyValue('--glyph-ink-l')),
        )
        .not.toBe('');
      expectNoPageErrors(pageErrors);
    });
});
