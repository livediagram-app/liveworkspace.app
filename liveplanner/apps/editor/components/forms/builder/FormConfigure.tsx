'use client';

// Configure Form (docs/specs/030-forms/forms.md "Responses Go To and Settings", docs/specs/026-plan/configure.md): the
// form's settings as every plan surface's are set up, from the corner's Form tool (an Editor's, outside Preview). Its
// presets (form-presets.ts, each a drawing of its own) over a Fine-Tune tile per part: Responses Go To (the picker,
// 480 px for Board and Card Type side by side), Taking Responses, Layout and Messages. Opened on a part when something
// asks for one (a paused form's Fix asks for Responses Go To; Tab Style's Form Settings row, Layout), through
// lib/settings-open-on.ts. Show Me Around, the Forms tour again, sits in its header.
import { useState } from 'react';
import type { Tab } from '@liveplanner/project';
import { patchForm } from '@liveplanner/forms';
import { lucideGlyph } from '@liveplanner/ui';
import {
  lucideClock,
  lucideMessageSquare,
  lucidePanelsTopLeft,
  lucideRoute,
} from '@liveworkspace/icons/lucide';
import type { FormLinkState } from '@/hooks/forms/useFormLink';
import { BoardSettingsSection } from '@/components/palette/PlanBoardMenuSection';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { ConfigureDialog } from '@/components/plan/configure/ConfigureDialog';
import { ConfigurePresetCard } from '@/components/plan/configure/configure-parts';
import { formConfigureHeroArt } from '@/components/plan/configure/configure-hero-arts';
import { trackSetup } from '@/components/plan/track-board-setup';
import { requestFormTourRelaunch } from '@/lib/form-tour';
import { takeOpenOn } from '@/lib/settings-open-on';
import { formDestinationOf } from '../form-destination';
import { DestinationPicker } from './DestinationPicker';
import { FormLayoutSettings, FormMessages, FormTakingResponses } from './FormSettingsParts';
import { FormPresetArt } from './FormPresetArt';
import { formPresets } from './form-presets';
import { useFormBuilder } from './form-builder-context';

const ResponsesIcon = lucideGlyph(lucideRoute, 15);
const TakingIcon = lucideGlyph(lucideClock, 15);
const LayoutIcon = lucideGlyph(lucidePanelsTopLeft, 15);
const MessagesIcon = lucideGlyph(lucideMessageSquare, 15);

export type FormSettingsSection = 'destination' | 'responses' | 'layout' | 'messages';

/** The corner tool Configure Form flies out of (plan-corner-tools.tsx). */
export const FORM_CONFIGURE_ANCHOR = '[data-tour-id="configure-form"]';

export function FormConfigure({
  tabs,
  link,
  onClose,
}: {
  tabs: readonly Tab[];
  link: FormLinkState;
  onClose: () => void;
}) {
  const b = useFormBuilder();
  const { form } = b;
  // The part asked for as it opened, read once; else none.
  const [open, setOpen] = useState<string | null>(() => takeOpenOn<FormSettingsSection>('form'));
  // The clock as it opened, for a preset's closing date.
  const [now] = useState(() => Date.now());
  const section = (id: FormSettingsSection) => ({
    open: open === id,
    onToggle: () => setOpen((s) => (s === id ? null : id)),
  });
  const published = !!link.link?.link;
  const taking = published && !!link.link?.link?.open;
  return (
    <ConfigureDialog
      kind="Form"
      subtitle="Start from a preset, then fine-tune any part."
      hero={formConfigureHeroArt}
      anchorSelector={FORM_CONFIGURE_ANCHOR}
      help={<HelpArticleLink article="planForms" variant="header" />}
      headerEnd={
        // The Forms tour, again (docs/specs/030-forms/forms.md "The Forms tour"). No room beside the title on a phone.
        <button
          type="button"
          onClick={() => {
            onClose();
            requestFormTourRelaunch();
          }}
          className="cursor-pointer rounded-md px-2 py-1 text-[12px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 max-sm:hidden dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-50"
        >
          Show Me Around
        </button>
      }
      presets={formPresets(form, now).map((p) => (
        <ConfigurePresetCard
          key={p.id}
          title={p.title}
          detail={p.detail}
          active={p.active}
          art={(className) => <FormPresetArt id={p.id} className={className} />}
          onPick={() => {
            b.actions.changeForm((f) => patchForm(f, p.patch));
            trackSetup(`Preset.Form.${p.id}`);
          }}
        />
      ))}
      onClose={onClose}
    >
      <BoardSettingsSection
        title="Responses Go To"
        icon={<ResponsesIcon />}
        summary={
          // Where they show now, else the tab they were last seen on (a board whose content is not here yet).
          formDestinationOf(form, tabs, b.types, null).destTab?.name ??
          tabs.find((t) => t.id === form.destination?.tabId)?.name ??
          'Not chosen yet'
        }
        width={480}
        {...section('destination')}
      >
        <div className="px-3 py-2">
          <DestinationPicker tabs={tabs} />
        </div>
      </BoardSettingsSection>
      <BoardSettingsSection
        title="Taking Responses"
        icon={<TakingIcon />}
        summary={
          !published
            ? 'Not published yet'
            : `${taking ? 'Open' : 'Closed'}, ${form.limit ? `up to ${form.limit}` : 'no limit'}`
        }
        width={380}
        {...section('responses')}
      >
        <FormTakingResponses link={link} />
      </BoardSettingsSection>
      <BoardSettingsSection
        title="Layout"
        icon={<LayoutIcon />}
        summary={form.width === 'wide' ? 'Wide' : 'Narrow'}
        width={340}
        {...section('layout')}
      >
        <FormLayoutSettings />
      </BoardSettingsSection>
      <BoardSettingsSection
        title="Messages"
        icon={<MessagesIcon />}
        summary={
          form.confirmation || form.closedMessage ? 'Your own messages' : 'The default messages'
        }
        width={380}
        {...section('messages')}
      >
        <FormMessages />
      </BoardSettingsSection>
    </ConfigureDialog>
  );
}
