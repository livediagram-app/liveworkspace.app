'use client';

import { addMonths, daysBetween } from '@livemanage/people';
import { useMenuButton } from '@liveworkspace/ui';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import {
  MenuActionRow,
  MenuGroupSeparator,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { monthAndYear, MONTHS } from '@/lib/person/dates';
import { alongTwelveMonths, moodPoints, moodY, type MoodPoint } from '@/lib/person/mood';
import { finished, RHYTHM_WORDS } from '@/lib/person/reading';
import { Face, FEELINGS, Press } from './bits';
import { useCan, usePersonPage, type Over } from './context';
import * as Icon from './icons';
import { MoodRibbon } from './MoodRibbon';
import { PersonFace } from './Photo';
import { useBand, type Band } from './useBand';
import { useLifted } from './useLifted';

/** The last twelve months' catchups, along the banner. One day alone is no line yet, so it has none. */
export function useMood(): MoodPoint[] {
  const { person, today } = usePersonPage();
  const points = moodPoints(finished(person), (day) => alongTwelveMonths(day, today));
  return new Set(points.map((p) => p.date)).size > 1 ? points : [];
}

const GAP_WEEKS = 5;

/** The widest gap a tough catchup came after, in words. */
function toughGap(points: readonly MoodPoint[]) {
  const gaps = points.slice(1).flatMap((point, i) => {
    const weeks = Math.floor(daysBetween(points[i]!.date, point.date) / 7);
    return point.level <= 1 && weeks >= GAP_WEEKS ? [{ point, weeks }] : [];
  });
  return gaps.toSorted((a, b) => b.weeks - a.weeks)[0] ?? null;
}

const LABEL = 'absolute top-2.5 -translate-x-1/2 text-xs font-medium text-white/80';

function MoodLine({ phone }: { phone: boolean }) {
  const { today } = usePersonPage();
  const points = useMood();
  if (points.length === 0) return <div className={phone ? 'h-4' : 'h-6'} />;
  const height = phone ? 132 : 176;
  const lowest = points.reduce((a, b) => (b.level < a.level ? b : a));
  const latest = points.at(-1)!;
  const faced = new Set([latest, ...(lowest.level < latest.level ? [lowest] : [])]);
  const gap = phone ? null : toughGap(points);
  // Its words sit on the side with no other face to cover.
  const before =
    gap !== null &&
    gap.point.x > 0.2 &&
    ![...faced].some((p) => p !== gap.point && p.x < gap.point.x && gap.point.x - p.x < 0.22);
  const first = Number(addMonths(`${today.slice(0, 7)}-01`, -11).slice(5, 7)) - 1;
  return (
    <>
      <p className="sr-only">
        {`How catchups felt over the last year: ${points.map((p) => FEELINGS[p.sentiment].word).join(', ')}.`}
      </p>
      <div aria-hidden>
        {MONTHS.map((_, i) =>
          phone && i % 2 ? null : (
            <span key={i} className={LABEL} style={{ left: `${((i + 0.5) / 12) * 100}%` }}>
              {MONTHS[(first + i) % 12]}
            </span>
          ),
        )}
      </div>
      <div aria-hidden className="relative mt-[30px]" style={{ height }}>
        <MoodRibbon points={points} height={height} />
        {points.map((p) => (
          <span
            key={p.id}
            className={`absolute -translate-1/2 rounded-full ${faced.has(p) ? 'z-[1] shadow-[0_0_0_3px_rgb(255_255_255/0.9),0_4px_16px_rgb(4_12_28/0.5)]' : 'size-[9px] bg-white shadow-[0_0_10px_rgb(255_255_255/0.7)]'}`}
            style={{
              // A face never hangs off the edge of the banner.
              left: `clamp(${faced.has(p) ? 22 : 5}px, ${p.x * 100}%, calc(100% - ${faced.has(p) ? 22 : 5}px))`,
              top: moodY(p.level, height),
            }}
          >
            {faced.has(p) ? <Face sentiment={p.sentiment} size={30} labelled /> : null}
          </span>
        ))}
        {gap ? (
          <span
            className={`absolute rounded-[9px] bg-[rgb(6_16_36/0.72)] px-[11px] py-[5px] text-[13px] font-medium whitespace-nowrap text-white ${before ? '-translate-x-full' : ''}`}
            style={{
              left: `${(gap.point.x + (before ? -0.03 : 0.03)) * 100}%`,
              top: moodY(gap.point.level, height) + 12,
            }}
          >
            {`${FEELINGS[gap.point.sentiment].word} after ${gap.weeks} weeks apart`}
          </span>
        ) : null}
      </div>
    </>
  );
}

const Fact = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <li className="flex min-w-0 items-center gap-[7px] text-sm font-medium text-white/90">
    <span aria-hidden className="shrink-0 text-white/75">
      {icon}
    </span>
    <span className="truncate">{children}</span>
  </li>
);

const jobOf = ({ title, team }: { title: string; team: string }) =>
  [title, team].filter(Boolean).join(', ');

/** At the top while the page scrolls under it, but on a phone, where it is part of the page and scrolls away. */
const STAYS = 'sticky top-(--banner-top,0px) phone:relative phone:top-0';

/** The Timeline's banner: the mood line, then who this is. */
export function Banner({ band }: { band: Band }) {
  const { person, open } = usePersonPage();
  const can = useCan();
  const { details } = person;
  const phone = band === 'phone';
  const job = jobOf(details);
  // The months start under the Share and account card.
  const moods = useMood().length > 0;
  // The page scrolls under it. The mood line goes first: only who this is, as tall as with no line, stays.
  const goes = moods ? (phone ? 146 : 238) : 0;
  const [banner, lifted] = useLifted(useIsMobileViewport() ? null : goes);
  return (
    <section
      ref={banner}
      data-lifted={lifted}
      aria-label={person.name}
      className={`person-banner z-20 shrink-0 overflow-hidden ${STAYS} ${phone || !moods ? '' : 'pt-14'}`}
      style={{ '--banner-top': `${-goes}px` } as CSSProperties}
    >
      <MoodLine phone={phone} />
      <div
        className={`flex flex-wrap items-end gap-x-[22px] gap-y-4 ${phone ? 'px-4 pb-4' : 'px-6 pb-6 min-[2260px]:px-10'}`}
      >
        <div className={`flex min-w-0 flex-1 items-end ${phone ? 'gap-4' : 'gap-[22px]'}`}>
          <PersonFace
            id={person.id}
            name={person.name}
            colour={person.details.style.colour}
            photo={person.details.photo}
            size={phone ? 78 : 112}
            ring={phone ? 3 : 4}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-2 pb-0.5">
            <h1
              className={`font-bold text-balance wrap-anywhere text-white ${phone ? 'text-[26px] leading-tight tracking-tight' : 'text-[40px] leading-[1.1] tracking-[-1.2px]'}`}
            >
              {person.name}
            </h1>
            {job ? (
              <p className="text-[17px] leading-tight font-medium text-white/95 max-sm:text-[15px]">
                {job}
              </p>
            ) : null}
            <Facts />
          </div>
        </div>
        {phone ? null : (
          // As wide as the Share and account card above it at least, so a long name never runs under that.
          <div className="flex min-w-48 items-center justify-end gap-2.5">
            {can('edit') ? (
              <>
                {band === 'tablet' ? null : (
                  <Press look="banner" onClick={() => open({ kind: 'connect' })}>
                    <Icon.Link />
                    Connect File
                  </Press>
                )}
                <Press look="bannerMain" onClick={() => open({ kind: 'catchup', id: null })}>
                  <Icon.Catchup />
                  Log Catchup
                </Press>
              </>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}

function Facts() {
  const { details } = usePersonPage().person;
  return (
    <ul className="flex min-w-0 flex-wrap gap-x-[18px] gap-y-1.5">
      {details.relation ? <Fact icon={<Icon.People />}>{details.relation}</Fact> : null}
      {details.rhythm === 'none' ? null : (
        <Fact icon={<Icon.Rhythm />}>{RHYTHM_WORDS[details.rhythm]}</Fact>
      )}
      {details.since ? (
        <Fact icon={<Icon.Clock />}>{`Since ${monthAndYear(details.since)}`}</Fact>
      ) : null}
    </ul>
  );
}

/** The other views' slim banner, with that view's own buttons. */
export function SlimBanner({ children }: { children?: ReactNode }) {
  const { person } = usePersonPage();
  const points = useMood();
  const job = jobOf(person.details);
  const [banner, lifted] = useLifted(useIsMobileViewport() ? null : 0);
  return (
    <section
      ref={banner}
      data-lifted={lifted}
      aria-label={person.name}
      className={`person-banner z-20 flex ${STAYS} min-h-[76px] shrink-0 items-center gap-3.5 overflow-hidden py-3 pr-[calc(var(--corner-card-span,0px)+24px)] pl-6 max-sm:px-4 min-[2260px]:pl-10`}
    >
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 w-3/5 opacity-70 [mask-image:linear-gradient(90deg,transparent,#000_35%)]"
      >
        <MoodRibbon points={points} />
      </div>
      <span className="relative">
        <PersonFace
          id={person.id}
          name={person.name}
          colour={person.details.style.colour}
          photo={person.details.photo}
          size={50}
          ring={3}
        />
      </span>
      <div className="relative min-w-0 flex-1">
        <h1 className="truncate text-xl font-bold tracking-tight text-white">{person.name}</h1>
        {job ? <p className="truncate text-sm font-medium text-white/95">{job}</p> : null}
      </div>
      <div className="relative flex shrink-0 items-center gap-2.5 max-sm:hidden">{children}</div>
    </section>
  );
}

/** What a view is, and what can be added to it. */
const ViewTitle = ({
  title,
  several,
  children,
}: {
  title: string;
  several: boolean;
  children?: ReactNode;
}) => (
  <div className={`flex items-center gap-3 ${several ? 'flex-wrap' : 'sm:flex-wrap'}`}>
    <h2
      className={`min-w-0 flex-1 text-xl font-semibold tracking-tight wrap-anywhere text-ink sm:basis-60 ${several ? 'basis-60' : 'max-sm:leading-6'}`}
    >
      {title}
    </h2>
    <div className={`flex shrink-0 gap-3 empty:hidden ${several ? 'max-sm:w-full' : ''}`}>
      {children}
    </div>
  </div>
);

/** The one thing to add to a view. On a phone it is a plus and a word, so that it fits beside the view's name. */
export function ViewButton({
  icon,
  name,
  word,
  className = '',
  onClick,
}: {
  icon: ReactNode;
  name: string;
  /** A phone's: part of the name, which stays what a screen reader says. */
  word: string;
  className?: string;
  onClick: () => void;
}) {
  const phone = useBand() === 'phone';
  return (
    <Press
      look="own"
      className={className}
      onClick={onClick}
      {...(phone ? { 'aria-label': name } : {})}
    >
      {phone ? <Icon.Plus /> : icon}
      {phone ? word : name}
    </Press>
  );
}

/** A view under its slim banner: its title, what can be added to it, and what it holds. */
export const ViewPage = ({
  title,
  actions,
  several = false,
  children,
}: {
  title: string;
  actions: ReactNode;
  /** More than one: on a phone they share a row under the title. */
  several?: boolean;
  children: ReactNode;
}) => (
  <>
    <SlimBanner />
    <div className="flex flex-1 flex-col gap-4 px-6 pt-4 pb-10 max-sm:p-4 min-[2260px]:px-10">
      <ViewTitle title={title} several={several}>
        {actions}
      </ViewTitle>
      {children}
    </div>
  </>
);

type Row = { label: string; icon: ReactNode; over: Over };

/** Everything else that can be done with a person. */
export function useMoreRows(): Row[][] {
  const { offline } = usePersonPage();
  const can = useCan();
  const row = (label: string, icon: ReactNode, over: Over): Row => ({ label, icon, over });
  return [
    can('edit')
      ? [
          row('Details', <Icon.Edit key="i" />, { kind: 'details' }),
          row('Style', <Icon.Style key="i" />, { kind: 'style' }),
          row('Connect File', <Icon.Link key="i" />, { kind: 'connect' }),
          row('Add Reminder', <Icon.Reminder key="i" />, { kind: 'reminder' }),
          row('Start a Review', <Icon.Star key="i" size={16} />, { kind: 'review' }),
        ]
      : [],
    [
      ...(offline
        ? []
        : [
            ...(can('edit')
              ? [row('Automations', <Icon.Automations key="i" />, { kind: 'automations' as const })]
              : []),
            ...(can('edit')
              ? [row('Snapshots', <Icon.History key="i" />, { kind: 'history' as const })]
              : []),
          ]),
      row('Export', <Icon.Export key="i" />, { kind: 'export' }),
    ],
    can('delete')
      ? [
          ...(offline
            ? []
            : [row('Take Offline', <Icon.Offline key="i" />, { kind: 'take-offline' as const })]),
          row('Delete Person', <Icon.Trash key="i" />, { kind: 'trash' }),
        ]
      : [],
  ].filter((group) => group.length > 0);
}

export function MoreMenu() {
  const { open } = usePersonPage();
  const menu = useMenuButton();
  const groups = useMoreRows();
  return (
    <>
      <Press look="icon" className="shrink-0" aria-label="More Options" {...menu.triggerProps}>
        <Icon.More />
      </Press>
      {menu.open && menu.trigger ? (
        <PortalMenu anchor={menu.trigger} onClose={menu.close}>
          <div className="min-w-48 py-1">
            {groups.map((rows, i) => (
              <Fragment key={i}>
                {i ? <MenuGroupSeparator /> : null}
                {rows.map((row) => (
                  <MenuActionRow
                    key={row.label}
                    plain
                    icon={row.icon}
                    label={row.label}
                    onClick={() => {
                      menu.close();
                      open(row.over);
                    }}
                  />
                ))}
              </Fragment>
            ))}
          </div>
        </PortalMenu>
      ) : null}
    </>
  );
}
