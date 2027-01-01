// What each of the five can see and do with the same person's file, in the page and at the API behind it.
import { expect, test } from '../fixtures';
import { apart, day, madePerson, SECRET, signIn, someone, type Door } from './people';

const COMMENT = { record: { kind: 'comment', date: day(0), text: 'A note of my own' } };
const MEETING = { record: { kind: 'meeting', date: day(0), title: 'Planning', text: '' } };

const link = async (api: Door, id: string, role: string) => {
  const made = await api<{ link: { code: string } }>('POST', `persons/${id}/share`, { role });
  expect(made.status).toBe(201);
  return made.body.link.code;
};

const ROLES = [
  { role: 'edit', comment: 201, meeting: 201, sees: { log: true, comment: true, more: true } },
  { role: 'participate', comment: 201, meeting: 403, sees: { log: false, comment: true } },
  { role: 'view', comment: 403, meeting: 403, sees: { log: false, comment: false } },
] as const;

for (const { role, comment, meeting, sees } of ROLES) {
  test(`a pass to ${role}`, async ({ page, browser }) => {
    const owner = await signIn(page, someone('Sam', 'Okafor'));
    const { id } = await madePerson(owner);
    const code = await link(owner, id, role);
    const guest = await apart(browser, someone('Ada', 'Lind'));
    await guest.page.goto(`/person/shared?s=${code}`);
    await expect(guest.page.getByRole('main').getByText('Ready for more').first()).toBeVisible();
    await expect(guest.page.getByRole('button', { name: 'Log Catchup' })).toHaveCount(
      sees.log ? 1 : 0,
    );
    await expect(guest.page.getByRole('button', { name: 'Comment', exact: true })).toHaveCount(
      sees.comment ? 1 : 0,
    );
    // Only its owner may pass it on or put it in the Trash.
    await guest.page.getByRole('button', { name: 'More Options' }).first().click();
    await expect(guest.page.getByText('Delete Person')).toHaveCount(0);

    const as = { 'X-Share-Code': code };
    expect((await guest.api('POST', `persons/${id}/records`, COMMENT, as)).status).toBe(comment);
    expect((await guest.api('POST', `persons/${id}/records`, MEETING, as)).status).toBe(meeting);
    expect((await guest.api('DELETE', `persons/${id}`, undefined, as)).status).toBeGreaterThan(399);
    await guest.page.context().close();
  });
}

test('an outsider learns nothing, not even a name', async ({ page, browser }) => {
  const owner = await signIn(page, someone('Sam', 'Okafor'));
  const { id } = await madePerson(owner);
  const outsider = await apart(browser, someone('Omar', 'Reyes'));
  for (const path of [`persons/${id}`, `persons/${id}/reviews`, `persons/${id}/snapshots`]) {
    const answer = await outsider.api('GET', path);
    expect(answer.status, path).toBe(404);
    expect(JSON.stringify(answer.body)).not.toContain('Robin');
  }
  expect((await outsider.api('POST', `persons/${id}/records`, COMMENT)).status).toBe(404);
  const { body } = await outsider.api<{ actions: unknown[] }>('GET', `actions?today=${day(0)}`);
  expect(body.actions).toEqual([]);

  await outsider.page.goto(`/person/${id}`);
  await expect(outsider.page.getByRole('heading', { name: 'Person Not Found' })).toBeVisible();
  const shown = await outsider.page.content();
  for (const words of ['Robin Vale', SECRET.note, SECRET.performance])
    expect(shown).not.toContain(words);
  await outsider.page.context().close();
});

test('a pass with a password opens only for whoever has it', async ({ page, browser }) => {
  const owner = await signIn(page, someone('Sam', 'Okafor'));
  const { id } = await madePerson(owner);
  const code = await link(owner, id, 'view');
  const set = await owner('PUT', `index/items/${id}/share-password`, { password: 'open sesame' });
  expect(set.status).toBe(200);

  const guest = await apart(browser, someone('Ada', 'Lind'));
  const closed = await guest.api('GET', `persons/${id}`, undefined, { 'X-Share-Code': code });
  expect(closed.status).toBeGreaterThan(399);
  expect(JSON.stringify(closed.body)).not.toContain('Robin');

  await guest.page.goto(`/person/shared?s=${code}`);
  const box = guest.page.locator('input[type="password"]');
  await box.fill('open says me');
  await box.press('Enter');
  await expect(guest.page.getByRole('alert').first()).toBeVisible();
  expect(await guest.page.content()).not.toContain('Robin Vale');
  await box.fill('open sesame');
  await box.press('Enter');
  await expect(guest.page.getByRole('main').getByText('Ready for more').first()).toBeVisible();
  await guest.page.context().close();
});

test('a link’s page names nobody before it is opened', async ({ page, browser }) => {
  const owner = await signIn(page, someone('Sam', 'Okafor'));
  const { id } = await madePerson(owner);
  const code = await link(owner, id, 'view');
  const stranger = await browser.newContext();
  const served = await (await stranger.request.get(`/person/shared?s=${code}`)).text();
  expect(served).not.toContain('Robin');
  const asked = await stranger.request.get(`/api/persons/${id}`, {
    headers: { 'X-Share-Code': code },
  });
  expect(asked.status()).toBe(401);
  await stranger.close();
});
