'use client';
// A Contact form's own settings, Where Answers Go (docs/specs/040-publishing/enquiries.md): Email and Plan, a switch
// each, and any other place, over the ONE ordinary rule the form has. It shows what that rule does and writes it only
// while it is plain steps in a row; a rule of the person's own is listed, never changed. Every state the rule can be in
// says that answers are kept, how many wait, and the one thing to press. Loaded as a Contact form is first selected.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, lucideGlyph } from '@livesites/ui';
import { CloseIcon, PlanIcon } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import {
  lucideGlobe,
  lucideHash,
  lucideMail,
  lucideUsers,
  lucideWebhook,
} from '@liveworkspace/icons/lucide';
import { AUTOMATION_FAILURES_TO_PAUSE } from '@liveworkspace/automations';
import { isAccessPause } from '@liveworkspace/automations/cross-app';
import type { ItemPart, ItemRuleBody } from '@liveworkspace/automations/item';
import { useAutomationsDoor } from '@liveworkspace/automations-ui/AutomationsContext';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import { localZone, useMinuteClock } from '@liveworkspace/automations-ui/screen-clock';
import { LimitNotice } from '@liveworkspace/subscription-ui';
import { SkeletonRows } from '@liveworkspace/ui';
import {
  ANSWER,
  ANSWER_CARD,
  answerCardStep,
  answerEmail,
  formRule,
  formRulesOf,
  isPlace,
  ownerEmail,
  placeLabel,
  siteZone,
  withPlace,
  withoutPlace,
  type Place,
} from '@livesites/design/automations';
import { contactPage, type Site, type SiteSection } from '@livesites/design/site';
import { ENQUIRY_UNSENT_KEPT_DAYS, type FormState } from '@livesites/api-schema/enquiries';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { useSiteItem } from '../automations/site-item';
import {
  ShortcutCard,
  ShortcutLink,
  ShortcutSwitch,
  monthSpent,
  type CardAction,
} from '../shortcuts/ShortcutCard';
import { NOT_SAVED, useShortcutRules, type ShortcutRules } from '../shortcuts/use-shortcut-rules';
import { FormOffers } from '../offers/lazy';
import { PanelSection } from '../site/site-ui';
import { AddPlace } from './AddPlace';
import { AnswerPlanPicker, NO_PLAN, planPicked, type AnswerPlan } from './AnswerPlanPicker';
import { contactPlanAsk } from './contact-plan-ask';
import { enquiriesApi, type EnquiriesWho } from './enquiries-client';
import { openEnquiries, readForms, useEnquiriesWho, useForms } from './enquiries-store';
import { keptWords, monthStarts, runsWords } from './enquiry-words';

const TITLE = 'Where Answers Go';
const LINE = 'text-xs text-pretty text-slate-600 dark:text-slate-300';

/** How long a rule the form was just given is waited for before the settings show without it. */
const RULE_WAIT_MS = 4000;

export function WhereAnswersGo({ site, section }: { site: Site; section: SiteSection }) {
  const shortcut = useShortcutRules();
  const who = useEnquiriesWho();
  const door = useAutomationsDoor();
  return (
    <PanelSection title={TITLE}>
      {shortcut && who ? (
        <FormSettings site={site} section={section} shortcut={shortcut} who={who} />
      ) : door ? (
        <Gate badges={door.badges ?? []} onOpen={door.open} />
      ) : (
        <p className={LINE}>Only people who can edit the whole site see where its answers go.</p>
      )}
    </PanelSection>
  );
}

/** A site in this browser alone, or somebody who hasn't signed in. */
function Gate({ badges, onOpen }: { badges: readonly string[]; onOpen: () => void }) {
  const signIn = badges.includes('Sign In');
  // One that is stored works for its visitors already: only its settings need an account.
  const local = badges.length !== 1 || !signIn;
  return (
    <ShortcutCard
      state="off"
      title={
        local
          ? signIn
            ? 'Sign In to Get Answers'
            : 'Sync This Site to Get Answers'
          : 'Sign In to See Where Answers Go'
      }
      line={
        local
          ? 'Visitors can’t send this form until the site is in your account.'
          : 'It is for people who can edit the whole site.'
      }
      actions={[{ label: signIn ? 'Sign In' : 'Sync Site', onSelect: onOpen }]}
    />
  );
}

/** The form's rule once it is known: the one it was just given is on its way until the list is read again. */
function useSettled(shortcut: ShortcutRules, form: FormState | undefined): boolean {
  const { rules, reload } = shortcut;
  const missing = !!form?.rule && !rules.some((r) => r.id === form.rule);
  const asked = useRef<readonly ItemListedRule[] | null>(null);
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!missing || asked.current) return;
    asked.current = rules;
    reload();
    const timer = setTimeout(() => setLate(true), RULE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [missing, rules, reload]);
  const [first] = useState(rules);
  // One deleted since is missing from the new list too.
  return !missing || late || rules !== first;
}

function FormSettings({
  site,
  section,
  shortcut,
  who,
}: {
  site: Site;
  section: SiteSection;
  shortcut: ShortcutRules;
  who: EnquiriesWho;
}) {
  const now = useMinuteClock();
  const view = useForms(who, section.id);
  const form = view.forms.find((f) => f.section === section.id);
  const settled = useSettled(shortcut, form);
  const { people } = useSiteItem();
  const found = useMemo(
    () => formRulesOf(shortcut.rules, section.id),
    [shortcut.rules, section.id],
  );
  const page = contactPage(site, section);
  const ask = useMemo(() => contactPlanAsk(site, section.id), [site, section.id]);
  // What a switch was just set to, until its save is answered: a failed one goes back.
  const [want, setWant] = useState<{ email?: boolean; plan?: boolean }>({});
  // A plan being chosen, before it has somewhere to land.
  const [draft, setDraft] = useState<AnswerPlan | null>(null);
  const [failed, setFailed] = useState(false);

  const places = found.kind === 'none' ? [] : found.places;
  const own = found.kind === 'own' ? found.rule : null;
  const steps = useMemo(() => own?.steps ?? [], [own]);
  const email = places.find((p) => p.key === 'email:owner');
  const plan = places.find((p) => p.step.kind === ANSWER_CARD);

  const write = useCallback(
    async (next: ItemPart[]): Promise<boolean> => {
      setFailed(false);
      const body: ItemRuleBody = own
        ? { ...bodyOf(own), steps: next }
        : formRule({ section: section.id, page }, next, {
            timeZone: siteZone(shortcut.rules, localZone()),
            rules: shortcut.rules,
          });
      // With nowhere left the rule goes: the site remembers this form has had one, so it is not made again.
      const ok =
        own && next.length === 0 ? await shortcut.remove(own) : await shortcut.set(own, body);
      setWant({});
      setFailed(!ok);
      if (ok) void readForms(who, section.id);
      return ok;
    },
    [own, section.id, page, shortcut, who],
  );

  const planKey = plan?.key ?? null;
  const planNow = plan ? planOf(plan.step) : NO_PLAN;
  const choose = (next: AnswerPlan) => {
    if (!planPicked(next)) return setDraft(next);
    setDraft(next);
    // One that didn't save goes back to what the rule has.
    void write(withPlace(steps, answerCardStep(next), planKey)).then(() => setDraft(null));
  };

  if (shortcut.status === 'error' || (view.status === 'failed' && !form))
    return (
      <ShortcutCard
        state="stopped"
        title="Couldn’t read where this form’s answers go"
        line="Answers are kept whatever happens here."
        actions={[
          {
            label: 'Try Again',
            onSelect: () => {
              shortcut.reload();
              void readForms(who, section.id);
            },
          },
        ]}
      />
    );
  if (!form || !settled || shortcut.status !== 'ready')
    return <SkeletonRows label="Loading where answers go" rows={2} lead="none" />;

  const busy = shortcut.busy !== null;
  const waiting = form.unsent;
  const seeEnquiries: CardAction = {
    label: 'See Enquiries',
    onSelect: () => openEnquiries({ form: section.id }),
  };
  const sendOn: CardAction[] =
    waiting > 0
      ? [
          {
            label: `Send ${waiting.toLocaleString('en')} On`,
            onSelect: () => openEnquiries({ filter: 'unsent', form: section.id, send: true }),
          },
        ]
      : [];
  const rule = found.kind === 'none' ? null : found.rule;
  const ruleState = stateOf(rule, shortcut);
  const error = failed
    ? shortcut.error && shortcut.error !== NOT_SAVED
      ? shortcut.error
      : 'Couldn’t save that. Check your connection and try again.'
    : null;
  const build = () => shortcut.access.open(buildTarget(own));
  // Switched off by hand, it says so, and its places are as they were left.
  const held = ruleState === 'off';

  return (
    <div className="flex flex-col gap-3">
      {form.moved && found.kind !== 'none' ? <Moved who={who} form={section.id} /> : null}
      {rule && ruleState !== 'on' ? (
        <StateCard
          state={ruleState}
          rule={rule}
          shortcut={shortcut}
          waiting={waiting}
          now={now}
          sendOn={sendOn}
          seeEnquiries={seeEnquiries}
        />
      ) : null}
      {found.kind === 'none' && !draft ? (
        <ShortcutCard
          state="spent"
          title="Answers aren’t sent to anyone"
          line={`They are kept in Enquiries for ${ENQUIRY_UNSENT_KEPT_DAYS} days, and we email you once a day while any are waiting.`}
          actions={[
            {
              label: 'Send to My Email',
              busy: busy && want.email === true,
              onSelect: () => {
                setWant({ email: true });
                void write([ownerEmail()]);
              },
            },
            seeEnquiries,
          ]}
        />
      ) : null}
      {found.kind === 'custom' ? (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-50">
            {found.rules.length > 1 ? 'Your own rules send these' : 'Your own rule sends these'}
          </p>
          <ul className="flex flex-col gap-1.5">
            {places.map((p, i) => (
              <PlaceRow key={`${p.key}-${i}`} place={p} name={nameOf(p.step, people)} />
            ))}
          </ul>
          {places.length === 0 ? <p className={LINE}>It sends them nowhere yet.</p> : null}
        </div>
      ) : (
        <>
          <ShortcutSwitch
            label="Email"
            hint={
              (want.email ?? !!email)
                ? `${view.ownerEmail ? `To ${view.ownerEmail}.` : 'To the site’s owner.'} Reply to it and the visitor gets your answer.`
                : undefined
            }
            checked={want.email ?? !!email}
            busy={busy && want.email !== undefined}
            disabled={held}
            onChange={(on) => {
              setWant({ email: on });
              void write(on ? withPlace(steps, ownerEmail()) : withoutPlace(steps, email!.key));
            }}
          />
          <div className="flex flex-col gap-2">
            <ShortcutSwitch
              label="Plan"
              checked={want.plan ?? (!!plan || draft !== null)}
              busy={busy && want.plan !== undefined}
              disabled={held}
              onChange={(on) => {
                if (on) return setDraft(NO_PLAN);
                setDraft(null);
                if (!plan) return;
                setWant({ plan: false });
                void write(withoutPlace(steps, plan.key));
              }}
            />
            {(plan || draft) && want.plan !== false ? (
              <AnswerPlanPicker
                value={draft ?? planNow}
                ask={ask}
                unreached={!draft && !!form.unreached?.includes(planNow.planId)}
                disabled={busy || held}
                onChange={choose}
              />
            ) : null}
          </div>
          {places.some((p) => p !== email && p !== plan) ? (
            <ul className="flex flex-col gap-1.5">
              {places
                .filter((p) => p !== email && p !== plan)
                .map((p) => (
                  <PlaceRow
                    key={p.key}
                    place={p}
                    name={nameOf(p.step, people)}
                    onRemove={busy || held ? null : () => void write(withoutPlace(steps, p.key))}
                  />
                ))}
            </ul>
          ) : null}
          <AddPlace
            shortcut={shortcut}
            disabled={busy || held}
            onAdd={(step) => write(joined(steps, step))}
            onBuild={build}
          />
        </>
      )}
      {error ? (
        <p role="alert" className="text-xs text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
      <RunsLine places={places} shortcut={shortcut} />
      {found.kind !== 'none' && ruleState === 'on' ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <ShortcutLink {...seeEnquiries} />
          <span className="ml-auto flex">
            <ShortcutLink label="Open Rule" onSelect={() => shortcut.openRule(found.rule)} />
          </span>
        </div>
      ) : null}
      {places.length > 0 && ruleState === 'on' && !error ? <FormOffers /> : null}
    </div>
  );
}

// ---- What is read of the rule ----------------------------------------------------------------------------------------

const bodyOf = ({
  name,
  trigger,
  conditions,
  steps,
  chain,
  timeZone,
}: ItemRuleBody): ItemRuleBody => ({ name, trigger, conditions, steps, chain, timeZone });

const planOf = (step: ItemPart): AnswerPlan => {
  const { kind: _kind, ...to } = step as unknown as AnswerPlan & { kind: string };
  return to;
};

/** A place added: one more address joins the email that goes to addresses already. */
function joined(steps: readonly ItemPart[], step: ItemPart): ItemPart[] {
  const to = step['to'] as { addresses?: string[] } | undefined;
  const at = to?.addresses
    ? steps.find((s) => s.kind === 'email' && 'addresses' in (s['to'] as object))
    : undefined;
  if (!at || !to?.addresses) return withPlace(steps, step);
  const had = (at['to'] as { addresses: string[] }).addresses;
  const addresses = [...new Set([...had, ...to.addresses])];
  return steps.map((s) => (s === at ? { ...s, to: { addresses } } : s));
}

/** Build a Rule: the form's own rule with one answer going elsewhere and everything else where it goes now, unsaved;
 *  with none of its own, the ready-made rule that does it. */
export function buildTarget(
  own: ItemListedRule | null,
): Parameters<ShortcutRules['access']['open']>[0] {
  if (!own) return { view: 'rule', ruleId: null, template: 'enquiry-person' };
  const step: ItemPart = {
    kind: 'if',
    conditions: [{ kind: ANSWER, field: 'all', op: 'contains', text: '' }],
    then: [answerEmail({ person: '' })],
    else: own.steps,
  };
  return {
    view: 'rule',
    ruleId: own.id,
    kept: {
      ruleId: own.id,
      body: { ...bodyOf(own), steps: [step] },
      picks: [{ path: 'steps.0.then.0', pick: 'person' }],
      part: null,
      base: own.edited.at,
    },
  };
}

type State = 'on' | 'off' | 'paused' | 'access' | 'spent';
function stateOf(rule: ItemListedRule | null, shortcut: ShortcutRules): State {
  if (rule?.paused) return isAccessPause(rule.paused.reason) ? 'access' : 'paused';
  if (rule && !rule.enabled) return 'off';
  return monthSpent(shortcut) ? 'spent' : 'on';
}

const fullStop = (text: string): string =>
  /[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`;

function StateCard({
  state,
  rule,
  shortcut,
  waiting,
  now,
  sendOn,
  seeEnquiries,
}: {
  state: Exclude<State, 'on'>;
  rule: ItemListedRule;
  shortcut: ShortcutRules;
  waiting: number;
  now: number;
  sendOn: readonly CardAction[];
  seeEnquiries: CardAction;
}) {
  const onOpen = () => shortcut.openRule(rule);
  const turning = shortcut.busy === 'turn' || shortcut.busy === 'takeOver';
  const error = shortcut.error;
  const kept = keptWords(waiting);
  switch (state) {
    case 'access':
      return (
        <ShortcutCard
          state="access"
          title={`Paused: ${rule.edited.by.name} can’t edit this site now`}
          line={`A rule sends as whoever made it. Take it over and it runs as you.${kept ? ` ${kept}` : ''}`}
          actions={[
            {
              label: 'Take Over Rule',
              busy: turning,
              onSelect: () => void shortcut.takeOver(rule),
            },
            ...sendOn,
          ]}
          onOpen={onOpen}
          error={error}
        />
      );
    case 'paused':
      return (
        <ShortcutCard
          state="paused"
          title={`Paused after ${AUTOMATION_FAILURES_TO_PAUSE} failures in a row`}
          line={[fullStop(rule.paused!.reason), kept || 'New answers are kept, not sent.'].join(
            ' ',
          )}
          actions={[
            { label: 'Resume', busy: turning, onSelect: () => void shortcut.turn(rule, true) },
            { label: 'See Why', onSelect: () => shortcut.openRuns(rule) },
            ...sendOn,
          ]}
          onOpen={onOpen}
          error={error}
        />
      );
    case 'off':
      return (
        <ShortcutCard
          state="off"
          title="Off. Answers are kept, not sent."
          line={
            waiting > 0
              ? `${waiting.toLocaleString('en')} ${waiting === 1 ? 'is' : 'are'} waiting in Enquiries.`
              : undefined
          }
          actions={[
            { label: 'Turn On', busy: turning, onSelect: () => void shortcut.turn(rule, true) },
            ...sendOn,
          ]}
          onOpen={onOpen}
          error={error}
        />
      );
    case 'spent': {
      const title = 'This month’s automation runs are used';
      const line = `${kept ? `${kept} New ones are kept too` : 'New answers are kept, not sent'}, and we email you once a day. Sending starts again on ${monthStarts(now)}.`;
      const { month, tier } = shortcut;
      const actions = [...sendOn, seeEnquiries];
      if (!month || !tier.settled)
        return (
          <ShortcutCard state="spent" title={title} line={line} actions={actions} onOpen={onOpen} />
        );
      return (
        <LimitNotice
          limitKey="automationRunsPerMonth"
          used={month.used}
          limit={month.limit}
          owner={tier.owner}
          near={false}
          title={title}
          sentence={line}
          secondaryAction={
            <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {actions.map((a) => (
                <ShortcutLink key={a.label} {...a} />
              ))}
              <ShortcutLink label="Open Rule" onSelect={onOpen} />
            </span>
          }
        />
      );
    }
  }
}

// ---- Rows ------------------------------------------------------------------------------------------------------------

const MailGlyph = lucideGlyph(lucideMail, 15);
const SlackGlyph = lucideGlyph(lucideHash, 15);
const TeamsGlyph = lucideGlyph(lucideUsers, 15);
const ToolGlyph = lucideGlyph(lucideWebhook, 15);
const AppGlyph = lucideGlyph(lucideGlobe, 15);

const nameOf = (step: ItemPart, people: readonly { id: string; name: string }[]): string => {
  const person = (step['to'] as { person?: string } | undefined)?.person;
  return (person && people.find((p) => p.id === person)?.name) || placeLabel(step);
};

function lineOf(step: ItemPart): { line: string; icon: ReactNode } {
  if (step.kind === 'email') return { line: 'Email', icon: <MailGlyph /> };
  if (step.kind === ANSWER_CARD)
    return { line: 'A card in this plan', icon: <PlanIcon size={15} /> };
  if (step.kind === 'notify')
    return step['via'] === 'slack'
      ? { line: 'Slack', icon: <SlackGlyph /> }
      : step['via'] === 'teams'
        ? { line: 'Microsoft Teams', icon: <TeamsGlyph /> }
        : { line: 'Another tool', icon: <ToolGlyph /> };
  return { line: isPlace(step) ? 'Another app' : '', icon: <AppGlyph /> };
}

function PlaceRow({
  place,
  name,
  onRemove,
}: {
  place: Place;
  name: string;
  onRemove?: (() => void) | null;
}) {
  const { line, icon } = lineOf(place.step);
  return (
    <li className="animate-slide-row-in flex min-h-11 items-center gap-2.5 rounded-lg border border-slate-200 bg-white py-1.5 pl-2.5 pr-1 dark:border-slate-700 dark:bg-slate-900">
      <span aria-hidden className="shrink-0 text-slate-600 dark:text-slate-300">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold text-slate-900 dark:text-slate-50">
          {name}
        </span>
        <span className="block truncate text-xs text-slate-600 dark:text-slate-300">
          {place.when ? `${place.when} · ${line}` : line}
        </span>
      </span>
      {onRemove === undefined ? null : (
        <button
          type="button"
          aria-label={`Stop Sending to ${name}`}
          disabled={onRemove === null}
          onClick={onRemove ?? undefined}
          className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-slate-500 outline-none hover:bg-slate-100 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50 max-sm:size-11 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <CloseIcon size={13} />
        </button>
      )}
    </li>
  );
}

function RunsLine({ places, shortcut }: { places: readonly Place[]; shortcut: ShortcutRules }) {
  const words = runsWords(places, shortcut.month);
  return words ? (
    <p data-runs-line="" className={`${LINE} tabular-nums`}>
      {words}
    </p>
  ) : null;
}

/** Said once to whoever opens a form whose place was a setting before. */
function Moved({ who, form }: { who: EnquiriesWho; form: string }) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const close = () => {
    setGone(true);
    void enquiriesApi.seen(who, form).then(
      () => readForms(who, form),
      () => {},
    );
  };
  return (
    <Callout tone="info" title="Your answers go where they did before">
      A rule sends them now, so you can add more places. Each answer uses 1 automation run.
      <span className="mt-2 flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="xs" onClick={close}>
          Got It
        </Button>
        <HelpArticleLink article="enquiries" variant="text" label="How Runs Work" />
      </span>
    </Callout>
  );
}
