// Signed out: someone can be kept in this browser alone, and nobody else's file can be reached.
import { expect, test } from './fixtures';

test('a person made signed out is kept in this browser', async ({ page }) => {
  await page.goto('/new');
  await page.getByRole('combobox', { name: 'Name' }).fill('Robin Vale');
  await page.getByRole('combobox', { name: 'Team' }).fill('Payments');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Create Person' }).click();
  await expect(page).toHaveURL(/\/person\//);
  await expect(page.getByRole('heading', { name: 'Robin Vale', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share, Offline' })).toBeVisible();

  await page.getByRole('button', { name: 'Log Catchup' }).first().click();
  const drawer = page.getByRole('dialog');
  await drawer.getByRole('button', { name: 'Good', exact: true }).click();
  await drawer.getByPlaceholder('What was said').fill('Settling in well.');
  await drawer.getByLabel('In one line').fill('A calm first week');
  await drawer.getByRole('button', { name: 'Finish Catchup' }).click();
  await expect(drawer).toBeHidden();
  await page.reload();
  await expect(page.getByRole('main').getByText('A calm first week').first()).toBeVisible();
});

test('a file that is not here asks a signed-out visitor to sign in', async ({ page }) => {
  await page.goto('/person/00000000-0000-4000-8000-000000000000');
  // The sign-in page hands straight on to the accounts site, often before this looks.
  await expect(page).toHaveURL(/\/sign-in|\/oauth2\/authorize/);
});
