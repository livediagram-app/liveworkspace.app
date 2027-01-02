// Who the signed-in specs are, and what they have. Everyone here is made up. The stack stands in for the
// liveworkspace accounts Worker and mints each person a real, verifiable token.
import type { Browser, Page } from '@playwright/test';
import type { RecordDTO, PersonDTO } from '@livemanage/api-schema';
import { E2E_SESSION_KEY } from '../../lib/workbench-keys';
import { expect } from '../fixtures';

export type Someone = { id: string; email: string; firstName: string; lastName: string };

/** An account nobody else in the run uses: the stack's records outlive one test. */
export const someone = (firstName: string, lastName: string): Someone => {
  const id = `user_${firstName.toLowerCase()}${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`;
  return { id, email: `${id.slice(5)}@example.com`, firstName, lastName };
};

/** Signs them in on this page, and answers a door to the API as them. */
export async function signIn(page: Page, who: Someone) {
  const minted = await page.request.get(
    `/e2e/token?sub=${who.id}&email=${encodeURIComponent(who.email)}`,
  );
  const token = await minted.text();
  await page.addInitScript(
    ([key, value]) => {
      // Not in a preview's own frame, which may keep nothing.
      if (window === window.top) localStorage.setItem(key, value);
    },
    [E2E_SESSION_KEY, JSON.stringify({ token, userId: who.id, ...who })] as const,
  );
  return async <T>(
    method: string,
    path: string,
    data?: unknown,
    headers: Record<string, string> = {},
  ) => {
    const response = await page.request.fetch(`/api/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, ...headers },
      ...(data === undefined ? {} : { data }),
    });
    const body = (await response.json().catch(() => ({}))) as T;
    return { status: response.status(), body };
  };
}
export type Door = Awaited<ReturnType<typeof signIn>>;

/** The same, in a browser of their own. */
export async function apart(browser: Browser, who: Someone) {
  const context = await browser.newContext();
  const page = await context.newPage();
  return { page, api: await signIn(page, who) };
}

export const day = (ago: number) =>
  new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);

/** Words that must reach nobody they were not meant for. */
export const SECRET = {
  note: 'Thinking about leaving in spring',
  performance: 'Missed the handover twice',
};

/** One person with a finished catchup (an open action in it), a bad performance entry and a comment. */
export async function madePerson(api: Door) {
  const made = await api<PersonDTO>('POST', 'persons', {
    name: 'Robin Vale',
    details: { email: 'robin.vale@example.com' },
  });
  expect(made.status).toBe(201);
  const { id } = made.body;
  const add = async (record: unknown) => {
    const added = await api<RecordDTO>('POST', `persons/${id}/records`, { record });
    expect(added.status).toBe(201);
    return added.body.id;
  };
  const catchup = await add({
    kind: 'catchup',
    date: day(3),
    time: null,
    minutes: 30,
    draft: false,
    sentiment: 'okay',
    headline: 'Ready for more',
    parts: [
      { id: 'p1', heading: 'Career', text: SECRET.note, shared: false },
      { id: 'p2', heading: 'Next Steps', text: 'Shadow the release', shared: true },
    ],
    themes: ['Growth'],
    actions: [{ id: 'a1', text: 'Book a mentor', due: day(-4), doneOn: null, assignee: null }],
  });
  await add({
    kind: 'performance',
    date: day(8),
    title: SECRET.performance,
    good: false,
    text: '',
    themes: [],
    catchup: null,
  });
  await add({ kind: 'comment', date: day(9), text: 'Asked a sharp question' });
  return { id, catchup };
}
