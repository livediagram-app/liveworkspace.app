// A GitHub on localhost, to try diagrams kept in GitHub with no GitHub App and nothing sent to the real one
// (docs/specs/027-repositories/blueprints/github-diagrams.md "Trying it locally"). It serves src/test-fake-github.ts:
// the REST API under /api, the sign-in and install pages, a repository made from a folder that holds a
// livediagram.toml, and pages to merge or close a pull request, change a file on main, take push access away, or have
// GitHub go down. Webhooks are signed and posted to the app as GitHub posts them.
//
//   corepack pnpm --filter @livediagram/api fake-github --env <file> [--app http://localhost:3100] [--port 3850]
//     [--dir <folder with livediagram.toml>]
//
// `--env` writes the App's settings the api needs to that file, throwaway ones made for this run: start the api with
// `wrangler dev --env-file <file>`. Never a .dev.vars. The people are ana and sam, who can push, and vic, who can read.
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { FakeGithub, type FakeDelivery } from '../src/test-fake-github.ts';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    env: { type: 'string' },
    app: { type: 'string', default: 'http://localhost:3100' },
    port: { type: 'string', default: '3850' },
    dir: { type: 'string', default: resolve(import.meta.dirname, '../../../..') },
  },
});
const port = Number(values.port);
const web = `http://localhost:${port}`;
const appOrigin = new URL(values.app).origin;
const dir = resolve(values.dir);

const gh = new FakeGithub();
const PEOPLE = ['ana', 'sam', 'vic'];
for (const p of PEOPLE) gh.addPerson(p);

// ---------- The repository, from the folder --------------------------------------------------------------------------

const toml = readFileSync(join(dir, 'livediagram.toml'), 'utf8');
const mirror = /^dir\s*=\s*"([^"]+)"/m.exec(toml)?.[1] ?? 'diagrams';
// This livediagram's own link: its address, and the setting that puts the repository in charge.
const linked = (inCharge: boolean): string => {
  const plain = toml
    .replace(/^host\s*=.*$/m, `host = "${appOrigin}"`)
    .replace(/^in_charge\s*=.*\n/m, '');
  return inCharge ? plain.replace(/^\[mirror\].*$/m, '$&\nin_charge = true') : plain;
};
const files: Record<string, string> = { 'livediagram.toml': linked(true) };
const folder = join(dir, mirror);
if (existsSync(folder))
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true }))
    if (entry.isFile() && /\.(json|md)$/.test(entry.name)) {
      const at = join(entry.parentPath, entry.name);
      files[relative(dir, at)] = readFileSync(at, 'utf8');
    }
const repo = gh.addRepository('acme/architecture', files, {
  private: true,
  push: ['ana', 'sam'],
  read: ['vic'],
  by: 'sam',
});

// ---------- Webhooks -------------------------------------------------------------------------------------------------

const said: string[] = [];
let muted = false;
async function post(d: FakeDelivery): Promise<void> {
  const { headers, body } = gh.signed(d);
  const answer = await fetch(`${appOrigin}/api/github/webhook`, { method: 'POST', headers, body })
    .then((r) => String(r.status))
    .catch((err: Error) => err.message);
  said.unshift(`${new Date().toLocaleTimeString()} ${d.event} ${d.id.slice(0, 8)}: ${answer}`);
  said.length = Math.min(said.length, 12);
}
gh.onDelivery = (d) => {
  if (!muted) void post(d);
};

// ---------- Pages ----------------------------------------------------------------------------------------------------

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const page = (title: string, body: string): string =>
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title>
<style>body{font:15px/1.5 system-ui;max-width:860px;margin:32px auto;padding:0 16px;color:#1f2328}button{font:inherit;padding:6px 12px;margin:2px}
pre,textarea{font:12px/1.5 ui-monospace,monospace;background:#f6f8fa;padding:10px;overflow:auto;width:100%;box-sizing:border-box}form{display:inline}
.tag{background:#ddf4ff;border-radius:99px;padding:2px 10px}</style><p><b>Fake GitHub</b> · <a href="/">everything</a></p><h1>${esc(title)}</h1>${body}`;
const act = (path: string, label: string, fields: Record<string, string> = {}): string =>
  `<form method="post" action="${esc(path)}">${Object.entries(fields)
    .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`)
    .join('')}<button>${esc(label)}</button></form>`;

const fileUrl = (path: string): string => `/${repo.fullName}/blob/${repo.branch}/${path}`;
const paths = (): string[] => [...repo.commits.get(repo.refs.get(repo.branch)!)!.files.keys()];

function home(): string {
  const inst = gh.installation;
  return page(
    'Everything',
    `<h2>${esc(repo.fullName)}</h2>
<p>${inst ? 'livediagram is installed.' : 'livediagram is not installed: connect from Tools, GitHub.'}
${inst ? act('/do/uninstall', 'Uninstall livediagram') : ''}</p>
<ul>${paths()
      .map((p) => `<li><a href="${esc(fileUrl(p))}">${esc(p)}</a></li>`)
      .join('')}</ul>
<p>${act('/do/charge', 'Put in_charge in livediagram.toml', { on: '1' })}${act('/do/charge', 'Take in_charge out')}</p>
<h2>Pull requests</h2><ul>${
      repo.pulls
        .map(
          (p) =>
            `<li><a href="/${repo.fullName}/pull/${p.number}">#${p.number} ${esc(p.title)}</a> ${p.state}</li>`,
        )
        .join('') || '<li>None yet</li>'
    }</ul>
<h2>People</h2><ul>${PEOPLE.map(
      (p) =>
        `<li>${p} ${repo.push.has(p) ? 'can push' : repo.read.has(p) ? 'can read' : 'has no access'} ${act('/do/access', 'Can push', { who: p, to: 'push' })}${act('/do/access', 'Can read', { who: p, to: 'read' })}${act('/do/access', 'Remove', { who: p, to: 'none' })}${act('/do/signout', 'End their sign-in', { who: p })}</li>`,
    ).join('')}</ul>
<h2>Trouble</h2><p>GitHub is ${gh.down ? 'down' : 'up'} ${act('/do/down', gh.down ? 'Bring it back' : 'Take it down')}
Webhooks are ${muted ? 'lost' : 'sent'} ${act('/do/mute', muted ? 'Send them' : 'Lose them')}
${act('/do/again', 'Send the last webhook again')}</p><pre>${esc(said.join('\n') || 'No webhooks yet')}</pre>`,
  );
}

function pullPage(number: number): string | null {
  const pull = repo.pulls.find((p) => p.number === number);
  if (!pull) return null;
  const clash = pull.state === 'open' && gh.conflicts(repo, pull);
  const main = repo.commits.get(repo.refs.get(repo.branch)!)!.files;
  const theirs = repo.commits.get(pull.head)!.files;
  const changed = [...new Set([...main.keys(), ...theirs.keys()])].filter(
    (p) => main.get(p)?.sha !== theirs.get(p)?.sha,
  );
  return page(
    `${pull.title} #${number}`,
    `<p><span class="tag">${pull.state}</span> ${esc(pull.by)} wants to merge <code>${esc(pull.branch)}</code> into ${esc(repo.branch)}</p>
<pre>${esc(pull.body)}</pre><p>Differs from ${esc(repo.branch)}: ${changed.map(esc).join(', ') || 'nothing'}</p>
${
  pull.state !== 'open'
    ? ''
    : `${clash ? '<p><b>This branch has conflicts.</b></p>' : act('/do/merge', 'Merge pull request', { number: String(number) })}${act('/do/close', 'Close pull request', { number: String(number) })}`
}`,
  );
}

function filePage(path: string): string {
  const text = gh.text(repo, path);
  return page(
    path,
    text === null
      ? '<p>Not on this branch.</p>'
      : `<form method="post" action="/do/file"><input type="hidden" name="path" value="${esc(path)}">
<p>Commit to ${esc(repo.branch)} as sam. Change a label, or break the JSON.</p><textarea name="text" rows="28">${esc(text)}</textarea>
<button>Commit</button></form>${act('/do/delete', 'Delete the file', { path })}`,
  );
}

// Sign in, or pick the repositories: both end back at the app's callback with a code, as GitHub ends them.
function door(url: URL, installing: boolean): string {
  const state = url.searchParams.get('state') ?? '';
  return page(
    installing ? 'Install livediagram on acme/architecture' : 'Sign in to authorize livediagram',
    `<p>As whom?</p>${PEOPLE.map((who) => act('/do/enter', who, { who, state, install: installing ? '1' : '' })).join('')}`,
  );
}

function doIt(what: string, form: URLSearchParams): string {
  const field = (k: string) => form.get(k) ?? '';
  const number = Number(field('number'));
  switch (what) {
    case 'enter': {
      const back = new URL('/api/github/callback', appOrigin);
      back.searchParams.set('code', gh.code(field('who')));
      back.searchParams.set('state', field('state'));
      if (field('install')) {
        back.searchParams.set('installation_id', String(gh.install(repo)));
        back.searchParams.set('setup_action', 'install');
      }
      return back.href;
    }
    case 'merge':
      gh.merge(repo, number, 'sam');
      return `/${repo.fullName}/pull/${number}`;
    case 'close':
      gh.close(repo, number);
      return `/${repo.fullName}/pull/${number}`;
    case 'file':
      // A form sends CRLF; git holds what the file had.
      gh.push(repo, { [field('path')]: field('text').replaceAll('\r\n', '\n') }, { by: 'sam' });
      return fileUrl(field('path'));
    case 'delete':
      gh.push(repo, { [field('path')]: null }, { by: 'sam' });
      return '/';
    case 'charge':
      gh.push(repo, { 'livediagram.toml': linked(field('on') === '1') }, { by: 'sam' });
      return '/';
    case 'access':
      repo.push.delete(field('who'));
      repo.read.delete(field('who'));
      if (field('to') === 'push') repo.push.add(field('who'));
      if (field('to') === 'read') repo.read.add(field('who'));
      return '/';
    case 'signout':
      gh.signOut(field('who'));
      return '/';
    case 'uninstall':
      gh.uninstall();
      return '/';
    case 'down':
      gh.down = gh.down ? null : 503;
      return '/';
    case 'mute':
      muted = !muted;
      return '/';
    case 'again': {
      const last = gh.deliveries.at(-1);
      if (last) void post(last);
      return '/';
    }
    default:
      return '/';
  }
}

async function answer(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const { pathname, search } = url;
  const text = await request.text();
  if (pathname.startsWith('/api/') || pathname === '/login/oauth/access_token')
    return gh.handle(
      request.method,
      `${pathname.replace(/^\/api(?=\/)/, '')}${search}`,
      request.headers,
      text,
    );
  if (request.method === 'POST' && pathname.startsWith('/do/')) {
    // Only its own pages press its buttons.
    if (request.headers.get('Origin') !== web)
      return new Response('Not from here', { status: 403 });
    const to = doIt(pathname.slice(4), new URLSearchParams(text));
    return new Response(null, { status: 303, headers: { Location: to } });
  }
  const html = (body: string) =>
    new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  if (pathname === '/login/oauth/authorize') return html(door(url, false));
  if (pathname === `/apps/${gh.app.slug}/installations/new`) return html(door(url, true));
  const [, pull] = new RegExp(`^/${repo.fullName}/pull/(\\d+)$`).exec(pathname) ?? [];
  const shown = pull ? pullPage(Number(pull)) : null;
  if (shown) return html(shown);
  const file = pathname.startsWith(`/${repo.fullName}/blob/`)
    ? decodeURIComponent(pathname.split('/').slice(5).join('/'))
    : null;
  return html(file ? filePage(file) : home());
}

createServer((req, res) => {
  void (async () => {
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    for await (const chunk of req) chunks.push(chunk as Uint8Array<ArrayBuffer>);
    const body = await new Blob(chunks).arrayBuffer();
    const out = await answer(
      new Request(`${web}${req.url}`, {
        method: req.method!,
        headers: Object.entries(req.headers).flatMap(([k, v]) =>
          typeof v === 'string' ? [[k, v] as [string, string]] : [],
        ),
        ...(body.byteLength > 0 && req.method !== 'GET' ? { body } : {}),
      }),
    );
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(new Uint8Array(await out.arrayBuffer()));
  })().catch((err: Error) => {
    console.error(`[fake-github] ${err.message}`);
    res.writeHead(500);
    res.end(err.message);
  });
}).listen(port, 'localhost', () => {
  console.log(`Fake GitHub on ${web}, for ${appOrigin}, holding ${dir}`);
});

if (values.env) {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pem = privateKey.export({ type: 'pkcs1', format: 'pem' }).toString().trim();
  const settings = {
    GITHUB_APP_ID: gh.app.id,
    GITHUB_APP_SLUG: gh.app.slug,
    GITHUB_APP_CLIENT_ID: gh.app.clientId,
    GITHUB_APP_CLIENT_SECRET: gh.app.clientSecret,
    GITHUB_APP_PRIVATE_KEY: `"${pem.replaceAll('\n', '\\n')}"`,
    GITHUB_WEBHOOK_SECRET: gh.app.webhookSecret,
    GITHUB_TOKEN_KEY: randomBytes(32).toString('base64'),
    GITHUB_API_URL: `${web}/api`,
    GITHUB_WEB_URL: web,
    APP_BASE_URL: appOrigin,
  };
  const text = Object.entries(settings).map(([k, v]) => `${k}=${v}\n`);
  writeFileSync(resolve(values.env), text.join(''), { mode: 0o600 });
  console.log(`The api's settings are in ${resolve(values.env)}`);
}
