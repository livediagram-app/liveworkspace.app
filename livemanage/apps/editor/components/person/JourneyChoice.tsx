'use client';

// A ready-made journey to start: a card with its path of phases on the Journeys tab, a row in the dialog's longer list.
import { GlyphDisc } from '@liveworkspace/ui';
import { JOURNEY_TEMPLATES, type JourneyTemplate } from '@livemanage/templates';
import type { ComponentType } from 'react';
import { plural } from '@/lib/person/dates';
import { IconBox, tintClass, type Tint } from './bits';
import * as Icon from './icons';

type Look = { icon: ComponentType<{ size?: number }>; tint: Tint };

/** Each its own mark, so a list of them can be told apart at a glance. */
const LOOKS: Readonly<Record<string, Look>> = {
  'new-starter': { icon: Icon.Sprout, tint: 'good' },
  'team-onboarding': { icon: Icon.People, tint: 'teal' },
  'engineer-ramp-up': { icon: Icon.Code, tint: 'blue' },
  'designer-ramp-up': { icon: Icon.Pen, tint: 'blue' },
  'product-ramp-up': { icon: Icon.Product, tint: 'blue' },
  'data-ramp-up': { icon: Icon.Data, tint: 'blue' },
  'sales-ramp-up': { icon: Icon.Handshake, tint: 'blue' },
  'marketing-ramp-up': { icon: Icon.Megaphone, tint: 'blue' },
  'support-ramp-up': { icon: Icon.Headphones, tint: 'blue' },
  'first-month-with-customers': { icon: Icon.Store, tint: 'blue' },
  'hands-on-ramp-up': { icon: Icon.Wrench, tint: 'blue' },
  'operations-ramp-up': { icon: Icon.Settings, tint: 'blue' },
  'senior-starter': { icon: Icon.Briefcase, tint: 'blue' },
  'first-time-manager': { icon: Icon.Crown, tint: 'own' },
  promotion: { icon: Icon.Trend, tint: 'own' },
  'new-skill': { icon: Icon.Book, tint: 'own' },
  mentor: { icon: Icon.Write, tint: 'own' },
  confidence: { icon: Icon.Sun, tint: 'okay' },
  'back-on-track': { icon: Icon.Compass, tint: 'okay' },
  'lighter-load': { icon: Icon.Leaf, tint: 'good' },
  'career-change': { icon: Icon.Shuffle, tint: 'teal' },
  'long-leave': { icon: Icon.Plane, tint: 'teal' },
  leaving: { icon: Icon.Luggage, tint: 'slate' },
};

const PLAIN: Look = { icon: Icon.Journey, tint: 'own' };
const BY_TITLE = new Map(JOURNEY_TEMPLATES.map((t) => [t.title, LOOKS[t.id]]));

/** A ready-made journey keeps its mark once started, for as long as it keeps its name. */
export const journeyLook = (title: string): Look => BY_TITLE.get(title) ?? PLAIN;

const stepsIn = ({ phases }: JourneyTemplate) => phases.reduce((n, p) => n + p.steps.length, 0);
const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-own-ink';

export function JourneyRow({
  template,
  onPick,
}: {
  template: JourneyTemplate;
  onPick: () => void;
}) {
  const { icon: Mark, tint } = journeyLook(template.title);
  return (
    <button
      type="button"
      onClick={onPick}
      className={`flex h-full w-full cursor-pointer items-start gap-3 rounded-[14px] border border-edge bg-card p-3.5 text-left transition-colors hover:border-own-edge hover:bg-inner ${FOCUS}`}
    >
      <IconBox tint={tint} size={38}>
        <Mark size={19} />
      </IconBox>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] leading-snug font-semibold text-ink">{template.title}</span>
        <span className="text-[13px] leading-snug text-body">{template.description}</span>
        <span className="pt-1 text-[13px] text-muted">
          {`${template.lasts}, ${plural(stepsIn(template), 'step')}`}
        </span>
      </span>
    </button>
  );
}

export function JourneyChoice({
  template,
  onPick,
}: {
  template: JourneyTemplate;
  onPick: () => void;
}) {
  const { icon: Mark, tint } = journeyLook(template.title);
  return (
    <button
      type="button"
      onClick={onPick}
      className={`group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-[18px] border border-edge bg-card text-left shadow-card transition-[border-color,box-shadow] duration-150 hover:border-own-edge hover:shadow-lg ${FOCUS}`}
    >
      <span className={`flex w-full items-center gap-3.5 px-5 py-4 max-sm:px-4 ${tintClass(tint)}`}>
        <Mark size={28} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[17px] leading-snug font-bold tracking-tight text-ink">
            {template.title}
          </span>
          <span className="text-sm text-body">
            {`${template.lasts}, ${plural(stepsIn(template), 'step')}`}
          </span>
        </span>
      </span>
      <span className="flex w-full flex-1 flex-col gap-5 p-5 max-sm:p-4">
        <span className="text-[15px] leading-snug text-body">{template.description}</span>
        <span className="mt-auto flex w-full">
          {template.phases.map((phase, i) => (
            <span key={phase.title} className="flex min-w-0 flex-1 flex-col gap-2">
              <span aria-hidden className="flex items-center">
                <GlyphDisc size={24} className={`text-[13px] font-bold ${tintClass(tint)}`}>
                  {i + 1}
                </GlyphDisc>
                {/* It leads to the next phase, so the last has none. */}
                {i < template.phases.length - 1 ? (
                  <span className="mx-1.5 h-0.5 flex-1 rounded-full bg-edge" />
                ) : null}
              </span>
              <span className="pr-2 text-[13px] leading-snug font-medium wrap-anywhere text-ink">
                {phase.title}
              </span>
            </span>
          ))}
        </span>
        <span className="flex items-center gap-1.5 border-t border-edge pt-3.5 text-sm font-semibold text-own-ink">
          See the Plan
          <span
            aria-hidden
            className="transition-transform duration-150 group-hover:translate-x-1 motion-reduce:transition-none"
          >
            <Icon.Arrow />
          </span>
        </span>
      </span>
    </button>
  );
}
