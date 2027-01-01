// The steps of a timed change (docs/specs/040-publishing/timed-changes.md "What a rule may change", "Words from
// outside"): Show a Notice, Change Part of a Page and Put It Back. What each may hold is checked here, for the
// builder, the api and agents alike: words, a picture or a link, never code; and words that hold a value from outside
// the site are always asked about first, whatever the rule says. What they do is the room's
// (apps/api/src/publish/timed). Pure.
import {
  dayShiftOf,
  id,
  obj,
  refuse,
  text,
  valuesIn,
  type TextCheck,
} from '@liveworkspace/automations';
import {
  defineAction,
  type ItemOwnRef,
  type ItemPart,
  type ItemRuleBody,
} from '@liveworkspace/automations/item';
import {
  NOTICE_LINK_WORDS_MAX,
  NOTICE_WORDS_MAX,
  SITE_LIMITS,
  isPicture,
  safeHref,
  safeSrc,
  type PartPicture,
  type PartValue,
  type SiteLink,
  type TimedPart,
} from '../site';

const GROUP = 'Website';
export const CHANGE_PART = 'change_part';
export const SHOW_NOTICE = 'show_notice';
export const PUT_BACK = 'put_back';

export type ShowNotice = {
  kind: 'show_notice';
  words: string;
  link?: { words: string; to: SiteLink };
  ask?: true;
};
/** One part of a page: any of its words, its link and its picture. `link: null` takes the link away. */
export type ChangePart = {
  kind: 'change_part';
  section: string;
  node: string;
  name?: string;
  text?: string;
  link?: SiteLink | null;
  picture?: PartPicture;
  ask?: true;
};
/** `change`: another rule's, by its id; absent, this rule's own. */
export type PutBack = { kind: 'put_back'; change?: string; name?: string };

// ---- Words from outside ----------------------------------------------------------------------------------------------

// The site's own facts. Everything else a text may hold was written by someone or something else: a person's name, a
// comment, a card, a call, another app's words, or AI's from any of them.
const OWN_VALUES: ReadonlySet<string> = new Set([
  'now',
  'now.date',
  'rule',
  'item.name',
  'item.url',
  'site.address',
]);

/** Whether words hold anything from outside the site. */
export const wordsFromOutside = (words: string): boolean =>
  valuesIn(words).some((name) => !OWN_VALUES.has(name) && dayShiftOf(name) === null);

/** Whether a step puts words from outside on the site: a person is asked first, always. */
export const stepFromOutside = (step: ItemPart): boolean => {
  const { link } = step as { link?: { words?: unknown } | null };
  return [step['words'], step['text'], link?.words].some(
    (w) => typeof w === 'string' && wordsFromOutside(w),
  );
};
const asks = (o: Record<string, unknown>): { ask?: true } =>
  o['ask'] === true || stepFromOutside(o as ItemPart) ? { ask: true } : {};
/** Whether a step waits for a person's yes, read again from its words however it was stored. */
export const stepAsks = (step: ItemPart): boolean => asks(step).ask === true;

// ---- Reading ---------------------------------------------------------------------------------------------------------

const BRACES = /\{\{/;
const LINK_MAX = 2000;

/** Where a rule's link goes: a page, a web address, an email or a section, and never a value or code. */
export function readRuleLink(value: unknown, path: string): SiteLink {
  const o = obj(value, path);
  const plain = (key: string): string => {
    const v = text(o[key], `${path}.${key}`, LINK_MAX).trim();
    return BRACES.test(v) ? refuse(`${path}.${key}`, `${path}.${key} can’t hold a value`) : v;
  };
  switch (o['kind']) {
    case 'page':
      return { kind: 'page', pageId: id(o['pageId'], `${path}.pageId`) };
    case 'section':
      return { kind: 'section', sectionId: id(o['sectionId'], `${path}.sectionId`) };
    case 'email': {
      const email = plain('email');
      return /^[^\s@<>"]+@[^\s@<>"]+$/.test(email)
        ? { kind: 'email', email }
        : refuse(`${path}.email`, `${path}.email must be an email address`);
    }
    case 'url': {
      const url = plain('url');
      return safeHref(url) === null
        ? refuse(`${path}.url`, `${path}.url must be a web address`)
        : { kind: 'url', url };
    }
    default:
      return refuse(`${path}.kind`, `${path}.kind must be page, url, email or section`);
  }
}

function readPicture(value: unknown, path: string): PartPicture {
  const o = obj(value, path);
  const src = text(o['src'], `${path}.src`, LINK_MAX).trim();
  if (BRACES.test(src) || src.startsWith('data:') || safeSrc(src) === null)
    refuse(`${path}.src`, `${path}.src must be a picture’s address`);
  const alt = typeof o['alt'] === 'string' ? o['alt'].trim() : '';
  if (BRACES.test(alt)) refuse(`${path}.alt`, `${path}.alt can’t hold a value`);
  return { src, alt: alt.slice(0, SITE_LIMITS.descriptionLength) };
}

const NAME_MAX = 200;
const named = (value: unknown): { name?: string } => {
  const name = typeof value === 'string' ? value.trim().slice(0, NAME_MAX) : '';
  return name ? { name } : {};
};
// An id, or nothing picked yet: a template's, which turns on once it is.
const pick = (value: unknown, path: string): string =>
  value === '' || value === undefined ? '' : id(value, path);

const quoted = (words: string): string => {
  const one = words.replace(/\s+/g, ' ').trim();
  return `“${one.length > 60 ? `${one.slice(0, 59).trimEnd()}…` : one}”`;
};

export const showNotice = defineAction<ShowNotice & ItemPart>({
  kind: SHOW_NOTICE,
  name: 'Show a Notice',
  group: GROUP,
  line: 'puts a bar of words across the top of every page, by itself',
  format:
    `{"kind":"show_notice","words":up to ${NOTICE_WORDS_MAX} letters,"link"?:{"words","to":{"kind":"page","pageId"}|` +
    '{"kind":"url","url"}|{"kind":"email","email"}},"ask"?:true} (a bar on every page, such as “We’re closed for ' +
    'Christmas”; live by itself with nobody’s unfinished edits; on an on_date with until it comes down then, and with ' +
    '"yearly" every year; values from outside the site always wait for a person’s yes)',
  writes: false,
  read: (value, path, ctx) => {
    const link = value['link'];
    const step = {
      kind: SHOW_NOTICE,
      words: text(value['words'], `${path}.words`, NOTICE_WORDS_MAX, ctx.text).trim(),
      ...(link === undefined || link === null
        ? {}
        : { link: readNoticeLink(link, `${path}.link`, ctx.text) }),
    };
    return { ...step, ...asks({ ...step, ask: value['ask'] }) } as ShowNotice & ItemPart;
  },
  defaults: () => ({ kind: SHOW_NOTICE, words: 'We’re closed at the moment.' }),
  words: (a) => [{ chip: `Show the Notice ${quoted(a.words)}` }],
  would: (a, ctx) =>
    `Would ${stepAsks(a) ? 'ask a person first, then ' : ''}show the notice ${quoted(ctx.fill(a.words))}`,
  summary: () => 'Show a Notice',
});

function readNoticeLink(value: unknown, path: string, check: TextCheck) {
  const o = obj(value, path);
  return {
    words: text(o['words'], `${path}.words`, NOTICE_LINK_WORDS_MAX, check).trim(),
    to: readRuleLink(o['to'], `${path}.to`),
  };
}

export const changePart = defineAction<ChangePart & ItemPart>({
  kind: CHANGE_PART,
  name: 'Change Part of a Page',
  group: GROUP,
  line: 'changes chosen words, a picture or a link on the live site, by itself',
  format:
    '{"kind":"change_part","section":section id,"node":node id,"name"?,"text"?:words,"link"?:{"kind":"page","pageId"}|' +
    '{"kind":"url","url"}|{"kind":"email","email"}|null,"picture"?:{"src","alt"},"ask"?:true} (at least one of text, ' +
    'link, picture; live by itself with nobody’s unfinished edits; put back at an on_date’s until; values from outside ' +
    'the site always wait for a person’s yes)',
  writes: false,
  read: (value, path, ctx) => {
    const { text: says, link, picture } = value;
    const step = {
      kind: CHANGE_PART,
      section: pick(value['section'], `${path}.section`),
      node: pick(value['node'], `${path}.node`),
      ...named(value['name']),
      ...(says === undefined
        ? {}
        : { text: text(says, `${path}.text`, SITE_LIMITS.textLength, ctx.text) }),
      ...(link === undefined
        ? {}
        : { link: link === null ? null : readRuleLink(link, `${path}.link`) }),
      ...(picture === undefined ? {} : { picture: readPicture(picture, `${path}.picture`) }),
    };
    if (says === undefined && link === undefined && picture === undefined)
      refuse(path, `${path} must change text, link or picture`);
    return { ...step, ...asks({ ...step, ask: value['ask'] }) } as ChangePart & ItemPart;
  },
  defaults: () => ({ kind: CHANGE_PART, section: '', node: '', text: 'Closed' }),
  words: (a) => [{ chip: `Change ${a.node ? partWords(a) : 'Part of a Page'}` }],
  would: (a, ctx) =>
    `Would ${stepAsks(a) ? 'ask a person first, then ' : ''}change ${partWords(a)}${
      a.text === undefined ? '' : ` to ${quoted(ctx.fill(a.text))}`
    }`,
  summary: () => 'Change Part of a Page',
});
const partWords = (a: Pick<ChangePart, 'name'>): string => (a.name ? quoted(a.name) : 'a part');

export const putBack = defineAction<PutBack & ItemPart>({
  kind: PUT_BACK,
  name: 'Put It Back',
  group: GROUP,
  line: 'takes down what a rule put up, so the page is as it was published',
  format:
    '{"kind":"put_back","change"?:id of the rule whose change comes down,"name"?} (absent: what this rule put up, as ' +
    'after a wait)',
  writes: false,
  read: (value, path) => ({
    kind: PUT_BACK,
    ...(value['change'] === undefined
      ? {}
      : { change: pick(value['change'], `${path}.change`), ...named(value['name']) }),
  }),
  defaults: () => ({ kind: PUT_BACK }),
  words: (a) => [
    {
      chip:
        a.change === undefined
          ? 'Put It Back'
          : `Put Back ${a.change ? quoted(a.name ?? 'a Rule') : 'a Rule’s Change'}`,
    },
  ],
  would: (a) =>
    a.change === undefined
      ? 'Would put back what this rule changed'
      : `Would put back ${quoted(a.name ?? 'what a rule changed')}`,
});

export const TIMED_REFS: readonly ItemOwnRef[] = [
  {
    field: 'node',
    noun: 'the part to change',
    title: 'The part',
    gone: 'The part it changes was deleted',
  },
  {
    field: 'change',
    noun: 'the rule to put back',
    title: 'The rule',
    gone: 'The rule it puts back is gone',
  },
];

// ---- What a rule puts up -----------------------------------------------------------------------------------------------

type Steps = Pick<ItemRuleBody, 'steps'>;
/** Every step the rule may take, an If / Else's included. */
export const stepsOf = (rule: Steps): ItemPart[] =>
  rule.steps.flatMap((s) =>
    s.kind === 'if'
      ? [...((s['then'] ?? []) as ItemPart[]), ...((s['else'] ?? []) as ItemPart[])]
      : [s],
  );

/** Whether a step lays something over the published site. */
export const isTimedStep = (step: ItemPart): boolean =>
  step.kind === CHANGE_PART ||
  step.kind === SHOW_NOTICE ||
  (step.kind === 'show_section' && step['live'] === true);
export const isTimedRule = (rule: Steps): boolean => stepsOf(rule).some(isTimedStep);

/** What a step puts up, its words filled in by `fill`. */
export function partsOfStep(step: ItemPart, fill: (words: string) => string): TimedPart[] {
  if (step.kind === SHOW_NOTICE) {
    const { words, link } = step as unknown as ShowNotice;
    return [
      {
        kind: 'notice',
        notice: {
          words: fill(words).slice(0, NOTICE_WORDS_MAX),
          ...(link
            ? { link: { words: fill(link.words).slice(0, NOTICE_LINK_WORDS_MAX), to: link.to } }
            : {}),
        },
      },
    ];
  }
  if (step.kind === 'show_section') {
    const s = step as unknown as {
      section: string;
      show: boolean;
      except?: ('tablet' | 'phone')[];
      name?: string;
    };
    return [
      {
        kind: 'part',
        target: { sectionId: s.section, nodeId: '', field: 'shown' },
        now: { show: s.show, ...(s.except ? { except: s.except } : {}) },
        ...(s.name ? { name: s.name } : {}),
      },
    ];
  }
  if (step.kind !== CHANGE_PART) return [];
  const s = step as unknown as ChangePart;
  const part = (field: 'text' | 'link' | 'picture', now: PartValue): TimedPart => ({
    kind: 'part',
    target: { sectionId: s.section, nodeId: s.node, field },
    now,
    ...(s.name ? { name: s.name } : {}),
  });
  return [
    ...(s.text === undefined ? [] : [part('text', fill(s.text))]),
    ...(s.link === undefined ? [] : [part('link', s.link)]),
    ...(s.picture === undefined ? [] : [part('picture', s.picture)]),
  ];
}

/** The pictures a rule would show, by address. */
export const timedPictures = (rule: Steps): string[] =>
  stepsOf(rule)
    .filter(isTimedStep)
    .flatMap((s) => partsOfStep(s, (w) => w))
    .flatMap((p) => (p.kind === 'part' && isPicture(p.now) ? [p.now.src] : []));
