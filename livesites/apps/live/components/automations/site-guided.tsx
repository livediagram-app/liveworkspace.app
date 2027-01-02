'use client';

// What makes livesites's Templates gallery suggest (docs/specs/013-workspace/automations.md "Templates", "Which come
// first", "The screen"): three for the kind of site this is, the six groups' icons and colours, the words people look
// for, the controls for what only a site asks (a part of the page, a plan for enquiries, what moves), what a site may
// lack, and the three that open with the page in them. Loaded with the screen.

import { useCallback, useMemo, useState } from 'react';
import {
  CHANGE_PART,
  CONTACT_ANSWERED,
  ownerEmail,
  suggestedFor,
  type ChangePart,
} from '@livesites/design/automations';
import {
  isCollectionRoute,
  pickableParts,
  pickPart,
  type PartPicture,
  type Site,
} from '@livesites/design/site';
import { siteKindOf, withArticle } from '@livesites/templates/site/kinds';
import { withPart, type ItemRuleBody } from '@liveworkspace/automations/item';
import type {
  GuidedTemplates,
  QuestionFieldProps,
} from '@liveworkspace/automations-ui/guided/types';
import { PanelField, PanelNote } from '@liveworkspace/automations-ui/step-panels/panel-parts';
import { Button, TextArea, lucideGlyph } from '@liveworkspace/ui';
import {
  lucideCalendar,
  lucideGlobe,
  lucideInbox,
  lucideRefreshCw,
  lucideScanEye,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import { PickWindow } from '@/components/timed/PickWindow';
import { openWithDates } from '@/components/timed/open-with-dates';
import { requestBarFlyout } from '@/components/site/site-editor-store';
import { KIND_APP } from '@/components/site/connected/connected-words';
import { useSite } from '@/components/site/useSite';
import { AnswerCardPanel } from './enquiry-panels';
import { sitePicture } from './site-picture-kinds';
import { useSiteRefs } from './site-refs';
import { ConnectedChangedPanel } from './website-panels';

const g = (path: Parameters<typeof lucideGlyph>[0]) => lucideGlyph(path, 15);

/** What a visitor presses to book, buy or sign up, as buttons say it. */
const BOOKS = ['book', 'buy', 'ticket', 'rsvp', 'register', 'sign up', 'reserve'];

/** The button an event's site is likely to change once the day has passed, or null. */
export function bookingButton(site: Site): Pick<ChangePart, 'section' | 'node' | 'name'> | null {
  for (const page of site.pages.filter((p) => !isCollectionRoute(p.route)))
    for (const part of pickableParts(site, page.id)) {
      const name = part.name.toLowerCase();
      if (part.fields.includes('link') && BOOKS.some((word) => name.includes(word)))
        return { section: part.sectionId, node: part.nodeId, name: part.name };
    }
  return null;
}

/** A part of the page, pressed there, and the words it becomes. */
function PartQuestion({ question, part, onPart }: QuestionFieldProps) {
  const { site } = useSite();
  const [picking, setPicking] = useState(false);
  const step = part as unknown as ChangePart & typeof part;
  const at = site && step.node ? pickPart(site, step.section, step.node) : null;
  const words = !at || !at.ok || at.part.fields.includes('text');
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
        <div className="min-w-0">
          <p className="text-[12px] text-slate-600 dark:text-slate-300">{question.label}</p>
          <p
            role="status"
            className="break-words text-[13px] font-medium text-slate-900 dark:text-slate-50"
          >
            {step.node ? (step.name ?? 'The part') : 'Nothing Picked Yet'}
          </p>
          {at && !at.ok ? (
            <p className="text-[12px] text-amber-800 dark:text-amber-200">{at.why}</p>
          ) : null}
        </div>
        <Button
          size="xs"
          variant="secondary"
          className="max-sm:min-h-11"
          disabled={!site}
          onClick={() => setPicking(true)}
        >
          {step.node ? 'Pick Another' : 'Press It on the Page'}
        </Button>
      </div>
      {words ? (
        <PanelField label="It Becomes">
          {(id) => (
            <TextArea
              id={id}
              rows={2}
              maxLength={300}
              value={step.text ?? ''}
              onChange={(e) => onPart({ ...part, text: e.target.value })}
            />
          )}
        </PanelField>
      ) : (
        <PanelNote>A picture changes in the builder, where you can choose the new one.</PanelNote>
      )}
      {picking && site ? (
        <PickWindow
          site={site}
          done={(picked) => {
            setPicking(false);
            if (!picked) return;
            const empty: PartPicture = { src: '', alt: '' };
            const { link: _link, picture: _picture, ...kept } = step;
            onPart({
              ...kept,
              kind: CHANGE_PART,
              section: picked.section,
              node: picked.node,
              name: picked.name,
              ...(picked.field === 'picture' ? { picture: empty } : {}),
              // A button's link goes with its words; plain words have none to take away.
              ...(step.link !== undefined && linked(site, picked) ? { link: step.link } : {}),
            });
          }}
        />
      ) : null}
    </div>
  );
}
const linked = (site: Site, at: { section: string; node: string }): boolean => {
  const pick = pickPart(site, at.section, at.node);
  return pick.ok && pick.part.fields.includes('link');
};

/** The plan each enquiry becomes a card in. */
function AnswerPlanQuestion({ part, onPart, outline }: QuestionFieldProps) {
  return (
    <AnswerCardPanel
      action={part as never}
      onChange={(next) => onPart(next)}
      outline={outline as never}
      invalidPath={null}
      branch={false}
      personless
    />
  );
}

/** Which plan is listened to, and the column a card moves to. */
function SourceQuestion({ part, onPart, outline, timeZone }: QuestionFieldProps) {
  return (
    <ConnectedChangedPanel
      trigger={part as never}
      onChange={(next) => onPart(next)}
      outline={outline as never}
      timeZone={timeZone}
      conditions={0}
    />
  );
}

/** What is made by going back to the page: a form, and something connected. */
function useSiteNeeds() {
  const { form, source } = useSiteRefs();
  const hasForm = form.length > 0;
  const hasSource = source.length > 0;
  return useMemo(
    () => ({
      form: {
        ready: hasForm,
        view: {
          badge: 'Needs a Form',
          title: 'This site has no contact form yet',
          line: 'Add a Contact section to a page. Your answers here are kept.',
          action: { label: 'Add a Form', run: () => requestBarFlyout('contact') },
        },
      },
      connected: {
        ready: hasSource,
        view: {
          badge: 'Needs Connected Content',
          title: 'This site shows nothing from your other apps yet',
          line: 'Add a section filled from an article or a plan. Your answers here are kept.',
          action: { label: 'Connect Content', run: () => requestBarFlyout('articles') },
        },
      },
    }),
    [hasForm, hasSource],
  );
}

function useSuggested(o: { on: ReadonlySet<string>; offered: (id: string) => boolean }) {
  const { site } = useSite();
  const { form } = useSiteRefs();
  const kind = siteKindOf(site?.settings.template);
  return {
    heading: kind ? `Suggested for ${withArticle(kind.name)}` : 'A Good Start',
    line: kind ? 'Picked for the kind of site this is.' : 'Three that suit any site.',
    ids: suggestedFor(kind?.kind ?? null, { ...o, form: form.length > 0 }),
  };
}

const POSTS = (name: string) => `livesites can’t post to ${name} yet.`;
// What people ask a site for that it can't do yet, by the word they type.
const CANNOT: Readonly<Record<string, string>> = {
  instagram: POSTS('Instagram'),
  facebook: POSTS('Facebook'),
  twitter: POSTS('X'),
  tiktok: POSTS('TikTok'),
  linkedin: POSTS('LinkedIn'),
  youtube: POSTS('YouTube'),
  pinterest: POSTS('Pinterest'),
  threads: POSTS('Threads'),
  bluesky: POSTS('Bluesky'),
  whatsapp: POSTS('WhatsApp'),
  telegram: POSTS('Telegram'),
  discord: POSTS('Discord'),
  sms: 'livesites can’t send text messages yet.',
  mailchimp: 'livesites can’t add people to a mailing list yet.',
  newsletter: 'livesites can’t send a newsletter to your visitors yet.',
};

/** What the page already says: the button that books, and the one plan it shows. */
function useGuess() {
  const { site } = useSite();
  const { source } = useSiteRefs();
  return useCallback(
    (id: string, body: ItemRuleBody): ItemRuleBody => {
      if (id === 'event-finished') {
        const button = site && bookingButton(site);
        return button ? withPart(body, 'steps.0', { ...body.steps[0]!, ...button }) : body;
      }
      if (id === 'update-from-plan') {
        const plans = source.filter((s) => s.app === KIND_APP.cards);
        const [only] = plans;
        return only && plans.length === 1
          ? withPart(body, 'trigger', { ...body.trigger, source: only.id, name: only.name })
          : body;
      }
      return body;
    },
    [site, source],
  );
}

export const SITE_GUIDED: GuidedTemplates = {
  here: 'For This Site',
  groups: {
    publishing: { glyph: g(lucideGlobe), tone: 'violet' },
    enquiries: { glyph: g(lucideInbox), tone: 'emerald' },
    dates: { glyph: g(lucideCalendar), tone: 'orange' },
    fresh: { glyph: g(lucideRefreshCw), tone: 'blue' },
    watching: { glyph: g(lucideScanEye), tone: 'red' },
    teamwork: { glyph: g(lucideUsers), tone: 'indigo' },
  },
  useSuggested,
  search: {
    placeholder: 'What would you like to happen? Try “closed” or “email”',
    also: ['Closed', 'Email', 'Friday', 'Slack'],
    cannot: CANNOT,
  },
  picture: sitePicture,
  fields: { part: PartQuestion, answer_plan: AnswerPlanQuestion, source: SourceQuestion },
  useNeeds: useSiteNeeds,
  useGuess,
  open: openWithDates,
  emailInstead: (step, body) =>
    body.trigger.kind === CONTACT_ANSWERED
      ? ownerEmail()
      : {
          kind: 'email',
          to: { owner: true },
          subject: 'News from {{item.name}}',
          body: step['text'],
        },
};
