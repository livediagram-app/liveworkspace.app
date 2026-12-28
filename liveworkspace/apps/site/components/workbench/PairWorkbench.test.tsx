// @vitest-environment jsdom
import { cleanup, fireEvent, render as mount, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ answers: [] as unknown[] }));
vi.mock('@/lib/account-api', async (original) => ({
  ...(await original<typeof import('@/lib/account-api')>()),
  accountApi: async () => api.answers.shift(),
}));
vi.mock('@/lib/session', () => ({ useSession: () => ({ state: 'in' }) }));
vi.mock('../teams/JoinPage', () => ({
  JoinShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

const { codeFrom, PairWorkbench, PendingRequest } = await import('./PairWorkbench');

afterEach(cleanup);

// The one pairing page (liveworkspace/docs/specs/011-workbench/workbench.md): its code from the address, and its question in the app's
// own words.
describe('the pairing page', () => {
  it('takes a code from the address only when it looks like one', () => {
    expect(codeFrom('?code=abcdefghijklmnopqrstuv')).toBe('abcdefghijklmnopqrstuv');
    expect(codeFrom('?code=short')).toBeNull();
    expect(codeFrom('')).toBeNull();
  });

  const request = {
    origin: 'https://127.0.0.1:5175',
    name: 'Agent',
    tokenName: 'Laptop',
    scope: 'project',
    expiresAt: 0,
    status: 'pending' as const,
    app: 'liveplanner' as const,
  };
  const render = (scope: string) =>
    renderToStaticMarkup(
      <PendingRequest
        step={{ kind: 'pending', request: { ...request, scope }, working: null, failed: false }}
        onAnswer={async () => {}}
      />,
    );

  it("asks for one app's items in its words", () => {
    const html = render('project');
    expect(html).toContain('liveplanner');
    expect(html).toContain('your plans');
    expect(html).toContain('It opens one plan at a time');
    expect(html).toContain('Laptop');
  });

  it('asks for the whole workspace in its own words', () => {
    expect(render('workspace')).toContain('your whole workspace in liveplanner');
  });

  const open = (...answers: unknown[]) => {
    api.answers = answers;
    window.history.replaceState(null, '', '/workbench/pair?code=abcdefghijklmnopqrstuv');
    mount(<PairWorkbench />);
  };

  it('says a question it could not read is that, and asks again', async () => {
    open({ ok: false, status: 0, error: 'offline' }, { ok: true, data: { request } });
    await screen.findByRole('heading', { name: 'Couldn’t open this request' });
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await screen.findByRole('heading', { name: 'Allow this workbench?' });
  });

  it('says a request nobody asked of this person is not there', async () => {
    open({ ok: false, status: 404, error: 'not_found' });
    await screen.findByRole('heading', { name: 'We couldn’t find this request' });
  });
});
