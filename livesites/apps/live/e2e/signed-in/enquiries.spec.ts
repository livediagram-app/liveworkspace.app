import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, startSite, test } from '../fixtures';
import { freshUserId, installSession } from './session';

// A Contact form's settings and Enquiries end to end (docs/specs/040-publishing/enquiries.md): a new form emails its
// owner with nothing set up, turning that off says where answers go instead, turning it on again makes the rule anew,
// and the same rule is the one on the Automations screen. A visitor's own post needs Cloudflare's person check, so what
// is kept and sent is the api's suites' to prove (apps/api/src/enquiries).

test.use({ viewport: { width: 1440, height: 900 } });

const settings = (page: Page) => page.locator('[data-panel-section="Where Answers Go"]');

/** Selects the Contact page's form by its row in the sidebar. */
async function openForm(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Show Sections of Contact' }).click();
  await page
    .locator('[data-site-map-section]')
    .filter({ hasText: /^Contact$/ })
    .first()
    .click();
  await settings(page).waitFor();
}

test('a new form emails its owner, and is switched off and on', async ({ page, pageErrors }) => {
  test.setTimeout(90_000);
  const id = freshUserId('enq');
  const email = `${id}@e2e.test`;
  await installSession(page, { id, firstName: 'Rosa', lastName: 'Baker', email });
  await startSite(page, { template: 'photographer' });
  await openForm(page);

  const group = settings(page);
  const mail = group.getByRole('switch', { name: 'Email' });
  await expect(mail).toBeChecked({ timeout: 15_000 });
  await expect(group).toContainText('1 run for each answer.');
  await mail.click();
  await expect(group).toContainText('Answers aren’t sent to anyone');
  await group.getByRole('button', { name: 'Send to My Email' }).click();
  await expect(mail).toBeChecked();
  await expect(group).not.toContainText('Answers aren’t sent to anyone');

  await group.getByRole('button', { name: 'See Enquiries' }).click();
  const window = page.getByRole('dialog', { name: 'Enquiries' });
  await expect(window).toContainText('No Enquiries Yet');
  await page.keyboard.press('Escape');
  await expect(window).toHaveCount(0);

  await group.getByRole('button', { name: 'Open Rule' }).click();
  await expect(page.getByRole('dialog', { name: 'Automations' })).toContainText(
    'Contact Form Answered',
  );
  expectNoPageErrors(pageErrors);
});
