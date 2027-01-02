// Every role against every request, run on each kind of store: the object's SQLite and the browser's own copy.
import { describe, expect, it } from 'vitest';
import type { PersonDTO, RecordDTO, ReviewDTO } from '@livemanage/api-schema';
import { DEFAULT_SCALE, readFile, writeFile, type Level } from '@livemanage/people';
import { personRequest, type Ask } from './request';
import type { PersonRows } from './rows';
import { CATCHUP, OWNER, PAT, caller } from './testing';

const NOW = 5000;
const REVIEW = { start: '2026-07-01', end: '2026-12-31' };
type Options = { pro?: boolean; agent?: string; id?: string };

function ask(
  store: PersonRows,
  level: Level | null,
  method: string,
  path: string,
  body?: unknown,
  { pro = false, agent, id = OWNER }: Options = {},
) {
  const request: Ask = { method, path: path.split('/').filter(Boolean), body };
  return personRequest(store, request, caller(level, id, agent ?? null), {
    now: NOW,
    limits: { reviews: pro ? null : 2 },
    keeper: 'Olive Owner',
    newId: () =>
      `new${store.count('records') + store.count('reviews') + store.count('reminders') + store.count('files')}`,
  });
}
const added = (store: PersonRows, record: object, id = OWNER, level: Level = 'edit') =>
  ask(store, level, 'POST', 'records', { record }, { id }).body as RecordDTO;
const COMMENT = { kind: 'comment', date: '2026-12-04', text: 'Praised in the all hands' };

export function requestSuite(testPerson: () => PersonRows) {
  /** A file with one of everything, and the ids of what is in it. */
  function filled() {
    const store = testPerson();
    const catchup = added(store, CATCHUP).id;
    const comment = added(store, COMMENT).id;
    const own = added(store, COMMENT, PAT, 'participate').id;
    const review = (ask(store, 'edit', 'POST', 'reviews', { content: REVIEW }).body as ReviewDTO)
      .id;
    const reminder = (
      ask(store, 'edit', 'POST', 'reminders', { text: 'Ask about leave' }).body as { id: string }
    ).id;
    const file = (
      ask(store, 'edit', 'POST', 'files', {
        app: 'livedocuments',
        itemId: 'd1',
        name: 'Growth plan',
      }).body as { id: string }
    ).id;
    return { store, catchup, comment, own, review, reminder, file };
  }
  type Filled = ReturnType<typeof filled>;

  it('never keeps what a connected file is called, which only the index may tell each reader', () => {
    const { store } = filled();
    expect(JSON.stringify(ask(store, 'owner', 'GET', '').body)).not.toContain('Growth plan');
  });

  describe('who may do what', () => {
    // Each route, with what each role is answered. `null` is someone with no grant. PAT is the caller, so `own` is
    // theirs, and so is the action a1.
    const routes: [
      string,
      (f: Filled) => [string, string, unknown?],
      Record<Level | 'none', number>,
    ][] = [
      [
        'reads the file',
        () => ['GET', ''],
        { owner: 200, edit: 200, participate: 200, view: 200, none: 404 },
      ],
      [
        'previews the email',
        (f) => ['GET', `summary/${f.catchup}`],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'renames them',
        () => ['PATCH', '', { name: 'Priya S' }],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'restyles them',
        () => ['PATCH', '', { details: { style: { colour: 'navy', backdrop: 'grid' } } }],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'adds a catchup',
        () => ['POST', 'records', { record: CATCHUP }],
        { owner: 201, edit: 201, participate: 403, view: 403, none: 404 },
      ],
      [
        'adds a performance entry',
        () => [
          'POST',
          'records',
          { record: { kind: 'performance', date: '2026-12-01', title: 'Led it', good: true } },
        ],
        { owner: 201, edit: 201, participate: 403, view: 403, none: 404 },
      ],
      [
        'adds a meeting',
        () => [
          'POST',
          'records',
          { record: { kind: 'meeting', date: '2026-12-01', title: 'Skip level' } },
        ],
        { owner: 201, edit: 201, participate: 403, view: 403, none: 404 },
      ],
      [
        'adds a comment',
        () => ['POST', 'records', { record: COMMENT }],
        { owner: 201, edit: 201, participate: 201, view: 403, none: 404 },
      ],
      [
        'changes a catchup',
        (f) => ['PUT', `records/${f.catchup}`, { version: 1, record: CATCHUP }],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'changes another’s comment',
        (f) => ['PUT', `records/${f.comment}`, { version: 1, record: COMMENT }],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'changes their own comment',
        (f) => ['PUT', `records/${f.own}`, { version: 1, record: COMMENT }],
        { owner: 200, edit: 200, participate: 200, view: 403, none: 404 },
      ],
      [
        'removes a catchup',
        (f) => ['DELETE', `records/${f.catchup}`],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'removes their own comment',
        (f) => ['DELETE', `records/${f.own}`],
        { owner: 200, edit: 200, participate: 200, view: 403, none: 404 },
      ],
      [
        'ticks their own action',
        (f) => ['PUT', `records/${f.catchup}/actions/a1`, { doneOn: '2026-12-09' }],
        { owner: 200, edit: 200, participate: 200, view: 403, none: 404 },
      ],
      [
        'ticks another’s action',
        (f) => ['PUT', `records/${f.catchup}/actions/a2`, { doneOn: '2026-12-09' }],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'marks an action as sent to a board, even their own',
        (f) => ['PUT', `records/${f.catchup}/actions/a1`, { sentTo: 'plan1' }],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'starts a review',
        () => ['POST', 'reviews', { content: REVIEW }],
        { owner: 201, edit: 201, participate: 403, view: 403, none: 404 },
      ],
      [
        'writes a review',
        (f) => ['PUT', `reviews/${f.review}`, { version: 1, content: REVIEW }],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'removes a review',
        (f) => ['DELETE', `reviews/${f.review}`],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'adds a reminder',
        () => ['POST', 'reminders', { text: 'Ask' }],
        { owner: 201, edit: 201, participate: 403, view: 403, none: 404 },
      ],
      [
        'ticks a reminder',
        (f) => ['PUT', `reminders/${f.reminder}`, { text: 'Ask', doneOn: '2026-12-09' }],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'removes a reminder',
        (f) => ['DELETE', `reminders/${f.reminder}`],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
      [
        'connects a file',
        () => ['POST', 'files', { app: 'livediagram', itemId: 'g1' }],
        { owner: 201, edit: 201, participate: 403, view: 403, none: 404 },
      ],
      [
        'disconnects a file',
        (f) => ['DELETE', `files/${f.file}`],
        { owner: 200, edit: 200, participate: 403, view: 403, none: 404 },
      ],
    ];
    const levels = ['owner', 'edit', 'participate', 'view', 'none'] as const;
    for (const [what, route, answers] of routes)
      for (const level of levels)
        it(`${level} ${what}: ${answers[level]}`, () => {
          const f = filled();
          const before = JSON.stringify(f.store.file());
          const [method, path, body] = route(f);
          const { status } = ask(f.store, level === 'none' ? null : level, method, path, body, {
            id: PAT,
            pro: true,
          });
          expect(status).toBe(answers[level]);
          if (status >= 400) expect(JSON.stringify(f.store.file())).toBe(before);
        });

    it('gives an outsider the same answer for an id that is there and one that is not', () => {
      const f = filled();
      const there = ask(f.store, null, 'DELETE', `records/${f.catchup}`);
      expect(ask(f.store, null, 'DELETE', 'records/nope')).toEqual(there);
      expect(ask(f.store, null, 'GET', '')).toEqual(there);
    });
    it('does not let a participant turn their comment into something else', () => {
      const f = filled();
      const put = ask(
        f.store,
        'participate',
        'PUT',
        `records/${f.own}`,
        { version: 1, record: CATCHUP },
        { id: PAT },
      );
      expect(put).toMatchObject({ status: 400, body: { error: 'kind_fixed' } });
    });
  });

  describe('what a reader is sent', () => {
    it('names who added a record and never whose account did', () => {
      const f = filled();
      const { body } = ask(f.store, 'participate', 'GET', '', undefined, { id: PAT });
      const person = body as PersonDTO;
      expect(person.records.find((r) => r.id === f.own)).toMatchObject({
        mine: true,
        addedBy: { name: 'Pat Participant', agent: null },
      });
      expect(person.records.find((r) => r.id === f.comment)).toMatchObject({ mine: false });
      expect(JSON.stringify(person)).not.toContain('addedById');
      expect(person.level).toBe('participate');
    });
    it('lists the newest first', () => {
      const store = testPerson();
      for (const date of ['2026-01-01', '2026-03-01', '2026-02-01'])
        added(store, { ...COMMENT, date });
      const { records } = ask(store, 'view', 'GET', '').body as PersonDTO;
      expect(records.map((r) => r.record.date)).toEqual(['2026-03-01', '2026-02-01', '2026-01-01']);
    });
  });

  describe('writing', () => {
    it('refuses a write made from an older version, with what is there now', () => {
      const f = filled();
      const record = { ...COMMENT, text: 'Second' };
      expect(
        ask(f.store, 'edit', 'PUT', `records/${f.comment}`, { version: 1, record }).body,
      ).toMatchObject({ version: 2 });
      expect(
        ask(f.store, 'edit', 'PUT', `records/${f.comment}`, { version: 1, record: COMMENT }),
      ).toMatchObject({
        status: 409,
        body: { error: 'conflict', current: { version: 2, record: { text: 'Second' } } },
      });
      ask(f.store, 'edit', 'PUT', `reviews/${f.review}`, { version: 1, content: REVIEW });
      expect(
        ask(f.store, 'edit', 'PUT', `reviews/${f.review}`, { version: 1, content: REVIEW }),
      ).toMatchObject({
        status: 409,
        body: { current: { version: 2 } },
      });
    });
    it('refuses what it can’t read, and leaves everything as it was', () => {
      const f = filled();
      const before = JSON.stringify(f.store.file());
      const bad: [string, string, unknown][] = [
        ['POST', 'records', { record: { kind: 'spell' } }],
        ['POST', 'records', null],
        ['PUT', `records/${f.catchup}`, { version: 1, record: { ...CATCHUP, date: 'soon' } }],
        ['PUT', `records/${f.catchup}/actions/a1`, { doneOn: 'soon' }],
        ['PUT', `records/${f.catchup}/actions/a1`, { sentTo: 'a plan' }],
        ['PATCH', '', { name: '  ' }],
        ['PATCH', '', { details: { email: 'not an email' } }],
        ['POST', 'reviews', { content: { start: '2026-12-01', end: '2026-01-01' } }],
        ['PUT', `reviews/${f.review}`, { version: 1, content: {} }],
        ['PUT', `reviews/${f.review}`, { version: 1, content: REVIEW, status: 'lost' }],
        ['POST', 'reminders', { text: '' }],
        ['PUT', `reminders/${f.reminder}`, { text: '' }],
        ['POST', 'files', { app: 'livemanage', itemId: 'p2' }],
      ];
      for (const [method, path, body] of bad)
        expect(ask(f.store, 'edit', method, path, body).status).toBe(400);
      expect(JSON.stringify(f.store.file())).toBe(before);
    });
    it('answers 404 for what is not there', () => {
      const { store, catchup } = filled();
      const gone: [string, string, unknown?][] = [
        ['PUT', 'records/x', { version: 1, record: COMMENT }],
        ['DELETE', 'records/x'],
        ['PUT', `records/${catchup}/actions/x`, { doneOn: null }],
        ['PUT', 'records/x/actions/a1', { doneOn: null }],
        ['PUT', 'reviews/x', { version: 1, content: REVIEW }],
        ['DELETE', 'reviews/x'],
        ['PUT', 'reminders/x', { text: 'x' }],
        ['DELETE', 'reminders/x'],
        ['DELETE', 'files/x'],
        ['GET', 'summary/x'],
        ['GET', 'elsewhere'],
        ['PUT', ''],
        ['POST', 'files/x', {}],
        ['POST', 'reminders/x', {}],
        ['POST', 'reviews/x', {}],
      ];
      for (const [method, path, body] of gone)
        expect([path, ask(store, 'edit', method, path, body).status]).toEqual([path, 404]);
      expect(
        ask(testPerson(), 'edit', 'PUT', `records/${added(store, COMMENT).id}/actions/a1`, {})
          .status,
      ).toBe(404);
    });
    it('has no actions on a record that isn’t a catchup', () => {
      const f = filled();
      expect(
        ask(f.store, 'edit', 'PUT', `records/${f.comment}/actions/a1`, { doneOn: null }).status,
      ).toBe(404);
    });
    it('takes an id a device made while offline, once', () => {
      const store = testPerson();
      expect(
        ask(store, 'edit', 'POST', 'records', { id: 'mine1', record: COMMENT }).body,
      ).toMatchObject({ id: 'mine1' });
      expect(ask(store, 'edit', 'POST', 'records', { id: 'mine1', record: COMMENT }).status).toBe(
        409,
      );
      expect(ask(store, 'edit', 'POST', 'records', { id: '', record: COMMENT }).status).toBe(400);
    });
    it('refuses an id that is taken or isn’t one, wherever a row is made', () => {
      const f = filled();
      const rows: [string, string, object][] = [
        ['reviews', f.review, { content: REVIEW }],
        ['reminders', f.reminder, { text: 'x' }],
        ['files', f.file, { app: 'livediagram', itemId: 'g' }],
      ];
      for (const [path, id, body] of rows) {
        expect(ask(f.store, 'edit', 'POST', path, { ...body, id }, { pro: true }).status).toBe(409);
        expect(
          ask(f.store, 'edit', 'POST', path, { ...body, id: 'a b' }, { pro: true }).status,
        ).toBe(400);
      }
    });
    it('ticks and unticks one action and nothing beside it', () => {
      const f = filled();
      ask(f.store, 'edit', 'PUT', `records/${f.catchup}/actions/a1`, { doneOn: '2026-12-09' });
      const { record, version } = f.store.record(f.catchup)!;
      expect(version).toBe(2);
      expect(record).toMatchObject({
        actions: [
          { id: 'a1', doneOn: '2026-12-09' },
          { id: 'a2', doneOn: null },
        ],
      });
      ask(f.store, 'edit', 'PUT', `records/${f.catchup}/actions/a1`, {});
      expect(f.store.record(f.catchup)!.record).toMatchObject({
        actions: [{ doneOn: null }, { doneOn: null }],
      });
    });
    it('changes only the details sent', () => {
      const store = testPerson();
      ask(store, 'edit', 'PATCH', '', {
        details: { title: 'Designer', email: 'priya@example.com' },
      });
      const { body } = ask(store, 'edit', 'PATCH', '', { details: { rhythm: 'weekly' } });
      expect(body).toMatchObject({
        name: 'Priya Shah',
        version: 3,
        details: { title: 'Designer', email: 'priya@example.com', rhythm: 'weekly' },
      });
    });
  });

  describe('a planned catchup', () => {
    const planned = (record: object) => {
      const store = testPerson();
      ask(store, 'edit', 'PATCH', '', { details: { planned: { date: '2026-12-31' } } });
      const { id, version } = added(store, { ...CATCHUP, date: '2026-12-31', draft: true });
      expect(store.head()!.details.planned).not.toBeNull();
      ask(store, 'edit', 'PUT', `records/${id}`, { version, record });
      return store.head()!.details.planned;
    };
    it('is over once one is finished on its day or after', () => {
      expect(planned({ ...CATCHUP, date: '2026-12-31', draft: false })).toBeNull();
    });
    it('is kept while the catchup is a draft, and for one logged from before it', () => {
      expect(planned({ ...CATCHUP, date: '2026-12-31', draft: true })).not.toBeNull();
      expect(planned({ ...CATCHUP, date: '2026-12-30', draft: false })).not.toBeNull();
    });
  });

  describe('an assistant', () => {
    it('is named on what it adds', () => {
      const store = testPerson();
      expect(
        ask(store, 'edit', 'POST', 'records', { record: COMMENT }, { agent: 'Claude' }).body,
      ).toMatchObject({
        addedBy: { name: 'Olive Owner', agent: 'Claude' },
      });
    });
    it('may give someone an address who has none, and never changes the one the summary goes to', () => {
      const store = testPerson();
      const address = (email: string | null) =>
        ask(store, 'edit', 'PATCH', '', { details: { email } }, { agent: 'Claude' });
      expect(address('priya@example.com').status).toBe(200);
      expect(address('priya@example.com').status).toBe(200);
      for (const other of ['else@example.com', null])
        expect(address(other)).toMatchObject({ status: 403, body: { error: 'needs_a_person' } });
      expect(store.head()!.details.email).toBe('priya@example.com');
    });
    it('never sends their actions to a board, which whoever can open that plan reads', () => {
      const store = testPerson();
      const to = (actionsTo: unknown, agent?: string) =>
        ask(store, 'edit', 'PATCH', '', { details: { actionsTo } }, agent ? { agent } : {});
      const board = { planId: 'plan1', board: 'b1', column: 'To Do' };
      expect(to(board, 'Claude')).toMatchObject({ status: 403, body: { error: 'needs_a_person' } });
      expect(store.head()!.details.actionsTo).toBeNull();
      expect(to(board).status).toBe(200);
      expect(to(board, 'Claude').status).toBe(200);
      expect(to({ ...board, planId: 'plan2' }, 'Claude').status).toBe(403);
      expect(to('file', 'Claude').status).toBe(200);
    });
    it('never marks a part to share, new or old, and never unmarks one', () => {
      const f = filled();
      const marked = { ...CATCHUP, parts: CATCHUP.parts.map((p) => ({ ...p, shared: !p.shared })) };
      const { id, record } = ask(
        f.store,
        'edit',
        'POST',
        'records',
        { record: marked },
        { agent: 'Claude' },
      ).body as RecordDTO;
      expect(record).toMatchObject({ parts: [{ shared: false }, { shared: false }] });
      expect(
        ask(
          f.store,
          'edit',
          'PUT',
          `records/${f.catchup}`,
          { version: 1, record: marked },
          { agent: 'Claude' },
        ).body,
      ).toMatchObject({
        record: {
          parts: [
            { id: 'n1', shared: false },
            { id: 'n2', shared: true },
          ],
        },
      });
      expect(id).toBeTruthy();
    });
  });

  describe('reviews', () => {
    const complete = (store: PersonRows, id: string, version: number, rating: number | null) =>
      ask(store, 'edit', 'PUT', `reviews/${id}`, {
        version,
        status: 'completed',
        content: { ...REVIEW, rating },
      });

    it('completes on a rating, and keeps the scale it was rated on when the scale changes', () => {
      const { store, review } = filled();
      expect(complete(store, review, 1, null)).toMatchObject({
        status: 400,
        body: { error: 'unrated' },
      });
      expect(complete(store, review, 1, 9)).toMatchObject({
        status: 400,
        body: { error: 'off-scale' },
      });
      expect(complete(store, review, 1, 4)).toMatchObject({
        status: 200,
        body: { status: 'completed' },
      });
      const scale = store.review(review)!.scale;
      expect(ask(store, 'edit', 'PATCH', '', { details: { scale: ['No', 'Yes'] } }).status).toBe(
        200,
      );
      expect(store.review(review)).toMatchObject({ scale, content: { rating: 4 } });
      expect(scale).toHaveLength(5);
    });
    it('a completed one is only changed by reopening it', () => {
      const { store, review } = filled();
      complete(store, review, 1, 4);
      expect(
        ask(store, 'edit', 'PUT', `reviews/${review}`, { version: 2, content: REVIEW }),
      ).toMatchObject({ status: 400, body: { error: 'review_completed' } });
      expect(
        ask(store, 'edit', 'PUT', `reviews/${review}`, {
          version: 2,
          status: 'in-progress',
          content: { ...REVIEW, rating: 2 },
        }),
      ).toMatchObject({
        status: 200,
        body: { status: 'in-progress', scale: expect.any(Array) as unknown },
      });
    });
    it('on Free holds two a person; Pro has no limit', () => {
      const { store } = filled();
      const start = (pro: boolean) =>
        ask(store, 'edit', 'POST', 'reviews', { content: REVIEW }, { pro });
      expect(start(false).status).toBe(201);
      expect(start(false)).toMatchObject({
        status: 402,
        body: { error: 'reviews_limit', used: 2, max: 2 },
      });
      expect(start(true).status).toBe(201);
    });
    it('a scale of one’s own is set, changed and reset on Free, by a person or an assistant', () => {
      const { store } = filled();
      const scale = (next: readonly string[], options: Options = {}) =>
        ask(store, 'edit', 'PATCH', '', { details: { scale: next } }, options);
      // Set while the space had Pro, then used and changed once it is back on Free.
      expect(scale(['Low', 'High'], { pro: true }).status).toBe(200);
      for (const options of [{}, { agent: 'Claude' }])
        for (const next of [['Low', 'High'], ['No', 'Nearly', 'Yes'], DEFAULT_SCALE]) {
          expect(scale(next, options)).toMatchObject({
            status: 200,
            body: { details: { scale: next } },
          });
          expect(store.head()!.details.scale).toEqual(next);
        }
    });
  });

  describe('hard limits', () => {
    it('stops at the most of each, and at the most text', () => {
      const store = testPerson();
      const full = (table: string) =>
        Object.assign(Object.create(store) as PersonRows, {
          count: (t: string) => (t === table ? 1e6 : 0),
        });
      expect(ask(full('records'), 'edit', 'POST', 'records', { record: COMMENT })).toMatchObject({
        status: 409,
        body: { error: 'too_many_records' },
      });
      expect(
        ask(full('reviews'), 'edit', 'POST', 'reviews', { content: REVIEW }, { pro: true }),
      ).toMatchObject({ status: 409, body: { error: 'too_many_reviews', max: 500 } });
      expect(
        ask(full('files'), 'edit', 'POST', 'files', { app: 'livediagram', itemId: 'g' }),
      ).toMatchObject({ status: 409, body: { error: 'too_many_files' } });
      const heavy = Object.assign(Object.create(store) as PersonRows, { bytes: () => 8_000_001 });
      expect(ask(heavy, 'edit', 'POST', 'records', { record: COMMENT })).toMatchObject({
        status: 413,
        body: { error: 'file_full' },
      });
    });
    it('counts the reminders still open, and unticking one as another', () => {
      const store = testPerson();
      const add = () => ask(store, 'edit', 'POST', 'reminders', { text: 'x' });
      const first = (add().body as { id: string }).id;
      const put = (doneOn: string | null) =>
        ask(store, 'edit', 'PUT', `reminders/${first}`, { text: 'x', doneOn }).status;
      for (let i = 1; i < 200; i++) expect(add().status).toBe(201);
      const full = { status: 409, body: { error: 'too_many_reminders', max: 200 } };
      expect(add()).toMatchObject(full);
      expect(put(null)).toBe(200);
      expect(put('2026-12-09')).toBe(200);
      expect(add().status).toBe(201);
      expect(put(null)).toBe(409);
      expect(readFile(writeFile(store.file()))?.reminders).toHaveLength(201);
    });
    it('lets nothing grow a full file, and lets what is in it be cut down', () => {
      const f = filled();
      const heavy = Object.assign(Object.create(f.store) as PersonRows, { bytes: () => 8_000_000 });
      const grown = 'x'.repeat(400);
      const put = (path: string, body: object) => ask(heavy, 'edit', 'PUT', path, body);
      const full = { status: 413, body: { error: 'file_full' } };
      const comment = (text: string) => ({ version: 1, record: { ...COMMENT, text } });
      expect(put(`records/${f.comment}`, comment(grown))).toMatchObject(full);
      expect(put(`records/${f.comment}`, comment('Short')).status).toBe(200);
      const review = `reviews/${f.review}`;
      expect(put(review, { version: 1, content: { ...REVIEW, goals: grown } })).toMatchObject(full);
      expect(put(review, { version: 1, content: REVIEW }).status).toBe(200);
      expect(put(`reminders/${f.reminder}`, { text: grown })).toMatchObject(full);
      expect(put(`reminders/${f.reminder}`, { text: 'Ask' }).status).toBe(200);
      expect(ask(heavy, 'edit', 'POST', 'reviews', { content: REVIEW })).toMatchObject(full);
    });
    it('measures text as it is sent, not by the letter', () => {
      const size = (text: string) => {
        const store = testPerson();
        added(store, { ...COMMENT, text });
        return store.bytes();
      };
      expect(size('あ'.repeat(100)) - size('a'.repeat(100))).toBe(200);
    });
  });

  describe('the summary email’s preview', () => {
    const preview = (store: PersonRows, id: string) =>
      ask(store, 'edit', 'GET', `summary/${id}`).body;
    it('is the email, holding only the agreed actions and the parts marked to share', () => {
      const f = filled();
      expect(preview(f.store, f.catchup)).toEqual({ ok: false, why: 'no_email' });
      ask(f.store, 'edit', 'PATCH', '', { details: { email: 'priya@example.com' } });
      const sent = preview(f.store, f.catchup);
      expect(sent).toMatchObject({ ok: true, to: 'priya@example.com' });
      const said = JSON.stringify(sent);
      for (const allowed of ['Move the launch', 'Book leave', 'Pair on the launch'])
        expect(said).toContain(allowed);
      for (const kept of [
        'Thinking of leaving',
        'A long month',
        'ough',
        'Workload',
        'Ask about leave',
      ])
        expect(said).not.toContain(kept);
    });
    it('says why there would be none', () => {
      const { store } = filled();
      ask(store, 'edit', 'PATCH', '', { details: { email: 'priya@example.com' } });
      const bare = { ...CATCHUP, parts: [], actions: [] };
      expect(preview(store, added(store, bare).id)).toEqual({ ok: false, why: 'nothing_to_send' });
      expect(preview(store, added(store, { ...CATCHUP, draft: true }).id)).toEqual({
        ok: false,
        why: 'draft',
      });
      expect(ask(store, 'edit', 'GET', `summary/${added(store, COMMENT).id}`).status).toBe(404);
    });
  });
}
