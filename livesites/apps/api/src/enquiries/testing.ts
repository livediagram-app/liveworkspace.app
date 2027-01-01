// Tests only: a site with Contact forms in its real room on node's SQLite, its emails, plans and live build stood in
// for, and a visitor who sends. Not a `.test.ts` file, so vitest doesn't collect it. A test mocks `../accounts/people`
// and `../publish/site-registry` with `addresses` and `live`.
import { defaultSiteTheme, parseSite, type Site } from '@livesites/design/site';
import type { Tab } from '@livesites/design';
import { ownerEmail, answerCardStep } from '@livesites/design/automations';
import type { ItemRule } from '@liveworkspace/automations/item';
import { vi } from 'vitest';
import type { Env } from '../types';
import {
  ANA,
  DOC,
  roomWorld,
  type RoomWorld,
} from '../site-room/automations/test-automation-world';

export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;
export const PLAN = { planId: 'plan_1', planName: 'Leads', cardTypeId: 'lead', status: 'new' };

export type Mail = { to: string; subject: string; html: string; replyTo?: string };
type Card = Record<string, unknown>;

/** What a person's id is emailed at, and what is live, read by the mocks. */
export const held = {
  addresses: new Map<string, string>(),
  live: null as Record<string, unknown> | null,
};

const field = (id: string, text: string, fieldKind: string) => ({
  id,
  type: 'field',
  props: { text, fieldKind },
});

/** A site of one page a form, each a Contact section; `sendTo`: the setting a form had before, by section. */
export function contactSite(sections: Record<string, { page?: string; sendTo?: unknown }>): Site {
  const raw = {
    settings: { name: 'Bakery' },
    pages: Object.entries(sections).map(([id, s]) => ({
      id: `p_${id}`,
      title: s.page ?? 'Order',
      route: `/${id}`,
    })),
    sections: Object.entries(sections).map(([id, s]) => ({
      id,
      pageId: `p_${id}`,
      kind: 'contact',
      root: {
        id: `root_${id}`,
        type: 'section',
        props: {},
        children: [
          field(`${id}_name`, 'Your Name', 'text'),
          field(`${id}_email`, 'Email', 'email'),
          field(`${id}_msg`, 'Message', 'textarea'),
        ],
      },
      ...(s.sendTo === undefined ? {} : { sendTo: s.sendTo }),
    })),
    components: [],
  };
  const site = parseSite(raw, defaultSiteTheme())!;
  // The old setting as an old site's JSON holds it: a parse drops it.
  return {
    ...site,
    sections: site.sections.map((s) => {
      const sendTo = sections[s.id]?.sendTo;
      return sendTo === undefined ? s : { ...s, sendTo };
    }),
  } as Site;
}

export const answers = (
  section: string,
  over: Partial<Record<'name' | 'email' | 'msg', string>> = {},
) => [
  { id: `${section}_name`, label: 'Your Name', kind: 'text', value: over.name ?? 'Ada Lovelace' },
  { id: `${section}_email`, label: 'Email', kind: 'email', value: over.email ?? 'ada@example.com' },
  {
    id: `${section}_msg`,
    label: 'Message',
    kind: 'textarea',
    value: over.msg ?? 'Two loaves, please',
  },
];

export type Row = {
  id: string;
  state: string;
  reason: string | null;
  places: Record<string, { state: string; reason?: string; label: string }>;
  rules: Record<string, { result?: string; why?: string; paid?: true }>;
  tries: number;
  retry_at: number | null;
  delete_after: number;
};

export type EnquiryWorld = RoomWorld & {
  mail: Mail[];
  cards: Card[];
  /** What liveplanner answers a card with. */
  planner: { status: number };
  emailDown: { code: string | null; on: boolean };
  /** A visitor's answer, kept; answers what became of it. */
  visit(section: string, id?: string, over?: Parameters<typeof answers>[1]): Promise<string>;
  /** The room's alarm a moment after what was just queued. */
  wake(ms?: number): Promise<void>;
  row(id: string): Row;
  enquiryRules(): ItemRule[];
  /** The owner's month of runs: how many are left, and what was spent. */
  month: { left: number; spent: number };
};

let n = 0;
export const newId = (): string => `visitor-message-${String((n += 1)).padStart(6, '0')}`;

export async function enquiryWorld(
  sections: Parameters<typeof contactSite>[0] = { sec_1: {} },
  { opened = true, ...extra }: Partial<Env> & { opened?: boolean } = {},
): Promise<EnquiryWorld> {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'debug').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const mail: Mail[] = [];
  const cards: Card[] = [];
  const planner = { status: 201 };
  const emailDown = { code: 'E_DOWN' as string | null, on: false };
  const env = {
    EMAIL: {
      send: async (m: Mail) => {
        if (emailDown.on)
          throw Object.assign(new Error('down'), emailDown.code ? { code: emailDown.code } : {});
        mail.push(m);
        return { messageId: 'm' };
      },
    },
    LIVEPLANNER_KEY: 'k',
    LIVEPLANNER_API: {
      fetch: async (req: Request) => {
        const body = await req.json<Card>();
        if (planner.status < 300 && !body['check']) cards.push(body);
        return new Response('{}', {
          status: body['check'] && planner.status === 201 ? 200 : planner.status,
        });
      },
    },
    SITES_BUCKET: {
      get: async () =>
        held.live ? { body: new Response(JSON.stringify({ contacts: held.live })).body } : null,
    },
    ...extra,
  } as unknown as Partial<Env>;
  held.addresses.set(ANA, 'ana@example.com');
  const w = roomWorld(env) as EnquiryWorld;
  const month = { left: 250, spent: 0 };
  // With Pro on: the owner's month, as the subscription service answers it.
  Object.defineProperty(w.room, 'tier', {
    value: {
      on: true,
      owner: 'you',
      fresh: () => true,
      refresh: async () => {},
      scope: () => null,
      spend: async (_what: string, runs = 1) => {
        if (month.left < runs) return { ok: false, used: 250, limit: 250 };
        month.left -= runs;
        month.spent += runs;
        return { ok: true, used: month.spent, limit: 250 };
      },
    },
  });
  await w.create([
    { id: 't1', name: 'Site', elements: [], site: contactSite(sections) } as unknown as Tab,
  ]);
  // An old site's stored JSON still holds the setting, which no save writes now.
  if (Object.values(sections).some((x) => x.sendTo !== undefined))
    w.db
      .prepare('UPDATE tabs SET data = json_set(data, ?, json(?)), rev = rev + 1')
      .run('$.site', JSON.stringify(contactSite(sections)));
  w.db.exec('DELETE FROM enquiry_forms; DELETE FROM enquiry_notes; DELETE FROM automation_rules');
  w.room.automations.store.load();
  // Opened once in the editor, as its maker left it: each form has its rule.
  if (opened) await w.send('GET', `/api/sites/${DOC}/enquiries/forms`);
  return Object.assign(w, {
    mail,
    cards,
    planner,
    emailDown,
    month,
    visit: async (section: string, id = newId(), over = {}) => {
      const taken = await w.room.takeEnquiry(DOC, {
        id,
        section,
        page: 'Order',
        answers: answers(section, over),
      });
      return taken === 'kept' ? id : taken;
    },
    wake: async (ms = 1500) => {
      vi.setSystemTime(Date.now() + ms);
      await w.alarm();
      await w.settled();
    },
    row: (id: string) => {
      const r = w.rows('SELECT * FROM enquiries WHERE id = ?', id)[0];
      if (!r) throw new Error(`no enquiry ${id}`);
      return {
        ...r,
        places: JSON.parse(String(r['places'])),
        rules: JSON.parse(String(r['rules'])),
      } as Row;
    },
    enquiryRules: () =>
      w
        .rows('SELECT body FROM automation_rules ORDER BY position')
        .map((r) => JSON.parse(String(r['body'])) as ItemRule),
  });
}

/** The form's rule with these steps, in place of the one it has. */
export async function sendTo(
  w: EnquiryWorld,
  steps: object[],
  over: object = {},
): Promise<ItemRule> {
  const [rule] = w.enquiryRules();
  const { name, trigger, conditions, chain, timeZone } = rule!;
  const res = await w.send('PUT', `/api/sites/${DOC}/automations/${rule!.id}`, {
    name,
    trigger,
    conditions,
    chain,
    timeZone,
    steps,
    ...over,
  });
  if (!res.ok) throw new Error(await res.text());
  return (await res.json<{ rule: ItemRule }>()).rule;
}

export const toOwner = ownerEmail;
export const toPlan = () => answerCardStep(PLAN);
export const toSlack = {
  kind: 'notify',
  via: 'slack',
  webhook: 'w1',
  name: 'Team',
  text: '{{answer.all}}',
};
