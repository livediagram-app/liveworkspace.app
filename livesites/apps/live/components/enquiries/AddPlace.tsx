'use client';
// Add Another Place (docs/specs/040-publishing/enquiries.md "The form's settings: Where Answers Go"): Slack, Teams,
// another person, another tool, or a rule of the person's own. A channel or a tool is one of the site's connections,
// picked in place; a person is one of the site's, or an address typed in.
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button, Select, lucideGlyph } from '@livesites/ui';
import { TextInput } from '@liveworkspace/ui';
import {
  lucideChevronDown,
  lucideHash,
  lucidePlus,
  lucideSplit,
  lucideUserPlus,
  lucideUsers,
  lucideWebhook,
} from '@liveworkspace/icons/lucide';
import { automationAddress, type AutomationVia } from '@liveworkspace/automations';
import type { ItemPart } from '@liveworkspace/automations/item';
import { useItemConnectionsState } from '@liveworkspace/automations-ui/item-connections';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import {
  MenuGroupSeparator,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { answerEmail, answerMessage } from '@livesites/design/automations';
import { MenuRow } from '../shortcuts/MenuRow';
import { ShortcutLink } from '../shortcuts/ShortcutCard';
import type { ShortcutRules } from '../shortcuts/use-shortcut-rules';
import { useSiteItem } from '../automations/site-item';
import { Problem } from './AnswerPlanPicker';

const PlusGlyph = lucideGlyph(lucidePlus, 14);
const DownGlyph = lucideGlyph(lucideChevronDown, 14);
const SlackGlyph = lucideGlyph(lucideHash, 16);
const TeamsGlyph = lucideGlyph(lucideUsers, 16);
const PersonGlyph = lucideGlyph(lucideUserPlus, 16);
const ToolGlyph = lucideGlyph(lucideWebhook, 16);
const RuleGlyph = lucideGlyph(lucideSplit, 16);

type Adding = AutomationVia | 'person';
const CARD =
  'animate-slide-row-in flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900';
const SELECT = 'h-8 w-full text-[13px] max-sm:h-11';

export function AddPlace({
  shortcut,
  disabled,
  onAdd,
  onBuild,
}: {
  shortcut: ShortcutRules;
  disabled: boolean;
  onAdd: (step: ItemPart) => Promise<boolean>;
  onBuild: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [adding, setAdding] = useState<Adding | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pick = (next: Adding) => () => {
    setAnchor(null);
    setAdding(next);
  };
  const close = () => {
    setAdding(null);
    button.current?.focus();
  };
  const add = async (step: ItemPart) => {
    if (await onAdd(step)) close();
  };
  return (
    <>
      <Button
        ref={button}
        variant="secondary"
        size="xs"
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        disabled={disabled}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
        className="w-full max-sm:min-h-11"
      >
        <PlusGlyph aria-hidden />
        Add Another Place
        <DownGlyph aria-hidden />
      </Button>
      {anchor ? (
        <PortalMenu anchor={anchor} placement="below" onClose={() => setAnchor(null)}>
          <MenuRow
            icon={<SlackGlyph />}
            label="Slack"
            line="Post it in a channel"
            onClick={pick('slack')}
          />
          <MenuRow
            icon={<TeamsGlyph />}
            label="Teams"
            line="Post it in a channel"
            onClick={pick('teams')}
          />
          <MenuRow
            icon={<PersonGlyph />}
            label="Another Person"
            line="Email someone else too"
            onClick={pick('person')}
          />
          <MenuRow
            icon={<ToolGlyph />}
            label="Another Tool"
            line="Send it to a web address"
            onClick={pick('webhook')}
          />
          <MenuGroupSeparator />
          <MenuRow
            icon={<RuleGlyph />}
            label="Build a Rule"
            line="Different answers to different people"
            onClick={() => {
              setAnchor(null);
              onBuild();
            }}
          />
        </PortalMenu>
      ) : null}
      {adding === 'person' ? (
        <AddPerson busy={shortcut.busy !== null} onAdd={add} onClose={close} />
      ) : adding ? (
        <AddConnection key={adding} via={adding} shortcut={shortcut} onAdd={add} onClose={close} />
      ) : null}
    </>
  );
}

const VIA: Readonly<Record<AutomationVia, { name: string; none: string }>> = {
  slack: { name: 'Slack Channel', none: 'This site isn’t connected to Slack yet.' },
  teams: { name: 'Teams Channel', none: 'This site isn’t connected to Teams yet.' },
  webhook: { name: 'Tool', none: 'This site has no web address to send to yet.' },
};

function AddConnection({
  via,
  shortcut,
  onAdd,
  onClose,
}: {
  via: AutomationVia;
  shortcut: ShortcutRules;
  onAdd: (step: ItemPart) => Promise<void>;
  onClose: () => void;
}) {
  const { access } = shortcut;
  const { status, connections, load, retry } = useItemConnectionsState({
    client: indexClient,
    scope: access.scope,
    signedIn: true,
  });
  useEffect(load, [load]);
  const list = connections.filter((c) => c.kind === via);
  const words = VIA[via];
  const addOne = () => access.open({ view: 'connections' });
  return (
    <div className={CARD}>
      {status === 'error' ? (
        <>
          <Problem>Couldn’t read this site’s connections.</Problem>
          <div className="flex gap-4">
            <ShortcutLink label="Try Again" onSelect={retry} />
            <ShortcutLink label="Cancel" onSelect={onClose} />
          </div>
        </>
      ) : status === 'ready' && list.length === 0 ? (
        <>
          <p className="text-xs text-pretty text-slate-700 dark:text-slate-200">{words.none}</p>
          <div className="flex gap-4">
            <ShortcutLink label="Add a Connection" onSelect={addOne} />
            <ShortcutLink label="Cancel" onSelect={onClose} />
          </div>
        </>
      ) : (
        <>
          <Select
            aria-label={words.name}
            size="md"
            value=""
            autoFocus
            disabled={status !== 'ready' || shortcut.busy !== null}
            onChange={(e) => {
              const c = list.find((x) => x.id === e.currentTarget.value);
              if (c) void onAdd(answerMessage(via, { id: c.id, name: c.name }));
            }}
            className="w-full"
            selectClassName={SELECT}
          >
            <option value="">
              {status === 'ready' ? `Choose a ${words.name}…` : 'Reading connections…'}
            </option>
            {list.map((c) => (
              <option key={c.id} value={c.id} disabled={c.pausedAt !== null}>
                {c.pausedAt === null ? c.name : `${c.name} (Paused)`}
              </option>
            ))}
          </Select>
          <div className="flex gap-4">
            <ShortcutLink label="Add a Connection" onSelect={addOne} />
            <ShortcutLink label="Cancel" onSelect={onClose} />
          </div>
        </>
      )}
    </div>
  );
}

// The select's value for an address typed in: no person's id.
const TYPED = '@';

function AddPerson({
  busy,
  onAdd,
  onClose,
}: {
  busy: boolean;
  onAdd: (step: ItemPart) => Promise<void>;
  onClose: () => void;
}) {
  const { people } = useSiteItem();
  const [who, setWho] = useState(people.length > 1 ? '' : TYPED);
  const [address, setAddress] = useState('');
  const [bad, setBad] = useState(false);
  const hintId = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const good = automationAddress(address);
    setBad(!good);
    if (good && !busy) void onAdd(answerEmail({ addresses: [good] }));
  };
  return (
    <form className={CARD} onSubmit={submit} noValidate>
      {people.length > 1 ? (
        <Select
          aria-label="Person"
          size="md"
          value={who}
          disabled={busy}
          onChange={(e) => {
            const next = e.currentTarget.value;
            setWho(next);
            if (next && next !== TYPED) void onAdd(answerEmail({ person: next }));
          }}
          className="w-full"
          selectClassName={SELECT}
        >
          <option value="">Choose a Person…</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          <option value={TYPED}>Type an Email Address…</option>
        </Select>
      ) : null}
      {who === TYPED ? (
        <>
          <TextInput
            compact
            type="email"
            autoFocus
            aria-label="Email address"
            placeholder="name@example.com"
            value={address}
            invalid={bad}
            hintId={hintId}
            onChange={(e) => {
              setAddress(e.currentTarget.value);
              setBad(false);
            }}
            className="max-sm:h-11"
          />
          <p id={hintId} className="text-xs text-slate-600 dark:text-slate-300">
            {bad
              ? 'That isn’t an email address.'
              : 'They can stop these emails from any one of them.'}
          </p>
        </>
      ) : null}
      <div className="flex items-center gap-4">
        {who === TYPED ? (
          <Button type="submit" size="xs" busy={busy} className="max-sm:min-h-11">
            Add
          </Button>
        ) : null}
        <ShortcutLink label="Cancel" onSelect={onClose} />
      </div>
    </form>
  );
}
