'use client';

// The panel of a diagram kept in GitHub (docs/specs/027-repositories/github-diagrams.md "In the editor"), opened from its
// badge: a popover, or a sheet on a phone. One screen for each place the diagram can stand, with the one thing to do
// next at its foot. It reads the store, so a move made by somebody else changes it while it is open.
import { useEffect, useId, useState, type ReactNode } from 'react';
import { lucideEye, lucideRefreshCw } from '@liveworkspace/icons/lucide';
import { Button, lucideGlyph } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { TIME } from '@liveworkspace/ui/date-format';
import { PopoverOrSheet } from '@liveworkspace/workbench/components/primitives/PopoverOrSheet';
import { GITHUB_PULL_TITLE_MAX, type GithubKeepView } from '@livediagram/api-schema';
import { GithubMarkIcon } from '@livediagram/ui';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { useGithubKeep } from '@/lib/github-keep-store';
import { LockIcon, PullIcon, UnlockIcon } from './github-glyphs';
import { GITHUB_ART } from './github-hero-art';
import {
  ChangeList,
  FileCard,
  OutButton,
  PANEL_BUTTON,
  PANEL_TEXT,
  PullCard,
  Steps,
} from './github-panel-parts';
import {
  byWhen,
  changeLines,
  firstName,
  problemWords,
  suggestedTitle,
  whenWords,
} from './github-words';
import { useGithubMoves, type GithubTrouble } from './use-github-moves';

const RefreshIcon = /* @__PURE__ */ lucideGlyph(lucideRefreshCw, 15);
const EyeIcon = /* @__PURE__ */ lucideGlyph(lucideEye, 16);

export const GITHUB_PANEL_WIDTH_PX = 404;

type Screen = {
  art: keyof typeof GITHUB_ART;
  title: string;
  sub?: string;
  body: ReactNode;
  foot?: ReactNode;
};

export function GithubKeepPanel({ anchor, onClose }: { anchor: HTMLElement; onClose: () => void }) {
  const ctx = useEditorContext();
  const documentId = ctx.documentId ?? '';
  const entry = useGithubKeep(documentId);
  const titleId = useId();
  const kept = entry !== null;
  // Let go while it was open (taken out of livediagram.toml, disconnected): an ordinary diagram has no panel.
  useEffect(() => {
    if (!kept) onClose();
  }, [kept, onClose]);
  const screen = useScreen(entry?.view ?? null, onClose);
  if (!entry) return null;
  return (
    <PopoverOrSheet
      anchor={anchor}
      name={screen.title}
      width={GITHUB_PANEL_WIDTH_PX}
      onClose={onClose}
    >
      {(sheet) => (
        <div data-github-panel="" className="flex min-h-0 flex-1 flex-col rounded-[inherit]">
          <HeroDialogHeader
            art={GITHUB_ART[screen.art]}
            titleId={titleId}
            title={screen.title}
            subtitle={screen.sub}
            help={<HelpArticleLink article="diagramsInGithub" variant="header" />}
            onClose={onClose}
            underHandle={sheet}
          />
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-4 pb-4 pt-[18px] sm:px-5">
            {screen.body}
          </div>
          {screen.foot ? (
            <div className="flex shrink-0 flex-col gap-2 border-t border-slate-200 px-4 pb-4 pt-3.5 sm:px-5 dark:border-slate-700">
              {screen.foot}
            </div>
          ) : null}
        </div>
      )}
    </PopoverOrSheet>
  );
}

const Para = ({ children }: { children: ReactNode }) => <p className={PANEL_TEXT}>{children}</p>;
const Hint = ({ children }: { children: ReactNode }) => (
  <p className="text-center text-xs leading-[17px] text-slate-600 dark:text-slate-400">
    {children}
  </p>
);

function Trouble({ trouble, unlocking }: { trouble: GithubTrouble; unlocking: boolean }) {
  if (trouble.error === 'github_unavailable')
    return (
      <Callout tone="error" size="md" role="alert" title="GitHub didn't answer.">
        {unlocking ? 'Nothing was unlocked.' : 'Your edits are safe.'} Try again in a moment.
      </Callout>
    );
  return (
    <Callout tone="error" size="md" role="alert">
      {trouble.message}
    </Callout>
  );
}

function useScreen(view: GithubKeepView | null, onClose: () => void): Screen {
  const ctx = useEditorContext();
  const documentId = ctx.documentId ?? '';
  const { busy, trouble, move, look, signIn, clear } = useGithubMoves({
    ownerId: ctx.selfParticipant.id,
    documentId,
    hasUnsavedChanges: ctx.hasUnsavedChanges,
    refresh: ctx.refreshGithubKeep,
  });
  const [sending, setSending] = useState(false);
  const [looking, setLooking] = useState(false);
  // What changed is worked out when asked, so it is asked as the panel opens.
  useEffect(() => void look(), [look]);
  const [title, setTitle] = useState<string | null>(null);
  const titleField = useId();

  if (!view)
    return {
      art: 'github',
      title: 'Kept in GitHub',
      body: (
        <div role="status" aria-label="Reading where it stands" className="flex flex-col gap-3">
          {[56, 40, 60].map((h) => (
            <div
              key={h}
              style={{ height: h }}
              className="rounded-lg bg-slate-100 motion-safe:animate-pulse dark:bg-slate-800"
            />
          ))}
        </div>
      ),
    };

  const { repository, pull, holder, problem, main, changes = [] } = view;
  const sub = repository?.name;
  const name = ctx.documentName.trim() || 'Untitled canvas';

  // ---------- Unlocking, and why not ----------
  const signedOut = view.login === null || trouble?.error === 'github_sign_in';
  const unlockButton = (label: string, variant: 'primary' | 'secondary' = 'primary') =>
    signedOut ? (
      <Button
        variant={variant}
        className={PANEL_BUTTON}
        disabled={busy !== null}
        onClick={() => void signIn()}
      >
        <GithubMarkIcon size={16} />
        {busy === 'sign-in' ? 'Going to GitHub…' : 'Continue with GitHub'}
      </Button>
    ) : (
      <Button
        variant={variant}
        className={PANEL_BUTTON}
        disabled={busy !== null}
        aria-busy={busy === 'unlock'}
        onClick={() => void move('unlock')}
      >
        {trouble && busy === null ? <RefreshIcon /> : <UnlockIcon />}
        {busy === 'unlock' ? 'Checking with GitHub…' : trouble ? 'Try Again' : label}
      </Button>
    );
  const askSignIn =
    view.mayUnlock && signedOut ? (
      <Callout tone="info" size="md" title="Sign in to GitHub once.">
        livediagram asks GitHub whether you can push, so it needs to know who you are there.
      </Callout>
    ) : null;
  const said =
    trouble && trouble.error !== 'github_sign_in' ? (
      <Trouble trouble={trouble} unlocking={!holder?.you} />
    ) : null;
  const onlyEditors = view.mayUnlock ? null : (
    <Para>
      {ctx.accountUserId
        ? 'Only its editors can unlock it.'
        : 'Its editors can unlock it once they sign in.'}{' '}
      {ctx.can.comment ? 'You can still comment.' : ''}
    </Para>
  );

  // ---------- The file can't be used ----------
  if (view.state === 'file_problem' && problem) {
    const words = problemWords(problem);
    return {
      art: 'problem',
      title: words.title,
      sub:
        problem.kind === 'deleted' && problem.at !== null
          ? `Deleted on main, ${whenWords(problem.at)}`
          : "You're seeing the last good version.",
      body: (
        <>
          {problem.kind === 'deleted' ? null : <FileCard view={view} />}
          <Callout tone="error" size="md" title={words.heading}>
            {words.text}
          </Callout>
        </>
      ),
      foot: (
        <>
          {problem.url ? <OutButton href={problem.url}>{words.link}</OutButton> : null}
          <Hint>Unlocking is off until the file can be read.</Hint>
        </>
      ),
    };
  }

  // ---------- Editing it yourself ----------
  if (holder?.you) {
    const making = busy === 'lock' || view.locking;
    const ahead = main?.ahead ? (
      <Callout tone="warning" size="md" title="Main changed too.">
        Keep going. The pull request will show both.
      </Callout>
    ) : null;
    const keepEditing = (
      <Button
        variant="ghost"
        className={PANEL_BUTTON}
        disabled={making}
        onClick={() => {
          clear();
          setSending(false);
        }}
      >
        Keep Editing
      </Button>
    );
    if ((sending || making) && view.unchanged)
      return {
        art: 'lock',
        title: 'Nothing Changed',
        sub: pull ? `It still matches #${pull.number}.` : 'It still matches the file on main.',
        body: (
          <>
            {said}
            {pull ? <PullCard pull={pull} /> : <FileCard view={view} />}
            <Para>
              {pull
                ? `Locking leaves #${pull.number} as it is. Someone else can then unlock it.`
                : 'Locking opens no pull request. Someone else can then unlock it.'}
            </Para>
          </>
        ),
        foot: (
          <>
            <Button
              className={PANEL_BUTTON}
              disabled={busy !== null || view.locking}
              onClick={() => void move('lock').then((ok) => ok && setSending(false))}
            >
              <LockIcon />
              {making ? 'Locking…' : 'Lock'}
            </Button>
            {keepEditing}
          </>
        ),
      };
    if (sending || making) {
      const words = title ?? pull?.title ?? suggestedTitle(changes, name);
      const send = () => {
        if (!words.trim() || busy !== null) return;
        void move('lock', words.trim()).then((ok) => {
          if (!ok) return;
          setSending(false);
          setTitle(null);
        });
      };
      return {
        art: 'lock',
        title: 'Lock and Send',
        sub: pull
          ? `Your change updates #${pull.number}.`
          : 'Your change goes in as a pull request.',
        body: (
          <>
            {said}
            {signedOut && trouble ? askSignIn : null}
            <ChangeList changes={changes} />
            <form
              className="flex flex-col gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <label
                htmlFor={titleField}
                className="text-[13px] font-semibold text-slate-900 dark:text-slate-50"
              >
                Pull Request Title
              </label>
              <input
                id={titleField}
                type="text"
                value={words}
                maxLength={GITHUB_PULL_TITLE_MAX}
                disabled={making}
                autoComplete="off"
                onChange={(e) => setTitle(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-60 pointer-coarse:h-11 pointer-coarse:text-base dark:border-slate-600 dark:bg-slate-950 dark:text-slate-50 dark:placeholder:text-slate-400"
              />
            </form>
            {view.login && view.branch ? (
              <p className="text-xs leading-[18px] text-slate-600 [overflow-wrap:anywhere] dark:text-slate-400">
                {pull ? 'Sent as ' : 'Opened as '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {view.login}
                </span>
                , into <span className="font-mono">{view.branch}</span>
              </p>
            ) : null}
          </>
        ),
        foot: (
          <>
            {signedOut && trouble ? (
              unlockButton('')
            ) : (
              <Button
                className={PANEL_BUTTON}
                disabled={making || !words.trim()}
                aria-busy={making}
                onClick={send}
              >
                <PullIcon />
                {making
                  ? 'Sending to GitHub…'
                  : pull
                    ? `Lock and Update #${pull.number}`
                    : 'Lock and Open Pull Request'}
              </Button>
            )}
            {keepEditing}
          </>
        ),
      };
    }
    const giveUp = async () => {
      onClose();
      const ok = await ctx.confirm({
        title: 'Give Up Editing?',
        message: pull
          ? `This goes back to the version in #${pull.number} and someone else can unlock it. Your change stays in History.`
          : "This goes back to main's version and someone else can unlock it. Your change stays in History.",
        confirmLabel: 'Give Up',
      });
      if (ok) await move('release');
    };
    return {
      art: 'unlock',
      title: "You're Editing",
      sub: `Unlocked at ${TIME.format(holder.since)}. Only you can change it.`,
      body: (
        <>
          {said}
          <Steps at={1} />
          {ahead}
          <ChangeList changes={changes} />
          <Para>Locks itself after an idle hour. Nothing you&apos;ve done is lost.</Para>
        </>
      ),
      foot: (
        <>
          <Button
            className={PANEL_BUTTON}
            disabled={busy !== null || looking}
            aria-busy={looking}
            onClick={() => {
              clear();
              setLooking(true);
              void look().then(() => {
                setLooking(false);
                setSending(true);
              });
            }}
          >
            <LockIcon />
            {pull ? `Lock and Update #${pull.number}…` : 'Lock and Open Pull Request…'}
          </Button>
          <Button
            variant="ghost"
            className={PANEL_BUTTON}
            disabled={busy !== null}
            onClick={() => void giveUp()}
          >
            Give Up Editing
          </Button>
        </>
      ),
    };
  }

  // ---------- Somebody else is ----------
  if (holder) {
    const first = firstName(holder.name);
    const here = ctx.livePresence.filter((p) => p.name === holder.name);
    const [them] = here;
    return {
      art: 'github',
      title: `${first} Is Editing`,
      sub: `Unlocked by ${holder.name} at ${TIME.format(holder.since)}`,
      body: (
        <>
          <FileCard view={view} />
          <Steps at={1} tone="sky" />
          <Callout tone="info" size="md" title="One person edits at a time.">
            It frees up when {first} locks it, or after an idle hour. {first}&apos;s work is kept
            either way.
          </Callout>
        </>
      ),
      foot:
        them && here.length === 1 ? (
          <Button
            variant="secondary"
            className={PANEL_BUTTON}
            onClick={() => {
              ctx.followMe.startFollowing(them.id);
              onClose();
            }}
          >
            <EyeIcon />
            {`Follow ${first}`}
          </Button>
        ) : undefined,
    };
  }

  // ---------- GitHub says they can't push ----------
  if (trouble?.error === 'github_no_push')
    return {
      art: 'github',
      title: "You Can't Unlock This",
      sub,
      body: (
        <>
          <FileCard view={view} />
          <Callout tone="info" size="md" role="alert" title="Unlocking needs push access.">
            GitHub says{' '}
            <span className="font-semibold">{trouble.login ?? view.login ?? 'you'}</span> can&apos;t
            push to {sub ?? 'this repository'}. Ask one of its admins, or leave a comment here.
          </Callout>
        </>
      ),
      foot: (
        <Button
          variant="secondary"
          className={PANEL_BUTTON}
          disabled={busy !== null}
          onClick={() => void move('unlock')}
        >
          <RefreshIcon />
          {busy === 'unlock' ? 'Checking with GitHub…' : 'Check Again'}
        </Button>
      ),
    };

  // ---------- A pull request waits ----------
  if (view.state === 'clash' || view.state === 'review') {
    const number = pull ? `#${pull.number}` : 'the pull request';
    const again = view.mayUnlock ? unlockButton('Unlock to Edit Again', 'secondary') : null;
    if (view.state === 'clash') {
      const [mine] = changeLines(changes).lines;
      return {
        art: 'warning',
        title: 'Changed in Both Places',
        sub: `Settle it in ${number} on GitHub.`,
        body: (
          <>
            {said}
            <Callout tone="error" size="md" title="Nothing was overwritten.">
              Main&apos;s file changed while this was being edited.
            </Callout>
            <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200 text-[13px] leading-[19px] text-slate-700 dark:divide-slate-700 dark:border-slate-700 dark:text-slate-200">
              {(
                [
                  ['Main', `Changed${main ? byWhen(main.by, main.at) : ''}`],
                  [
                    pull?.byYou ? 'Yours' : 'Here',
                    mine
                      ? `${mine.name} ${mine.verb}${mine.tab ? ` on ${mine.tab}` : ''}`
                      : pull?.title,
                  ],
                ] as const
              ).map(([term, text]) => (
                <div key={term} className="grid grid-cols-[58px_1fr] gap-2.5 px-3 py-2.5">
                  <dt className="font-semibold text-slate-900 dark:text-slate-50">{term}</dt>
                  <dd className="[overflow-wrap:anywhere]">{text}</dd>
                </div>
              ))}
            </dl>
            {askSignIn}
            <Para>
              You&apos;re seeing {pull?.byYou ? 'your version' : 'the edited version'} until
              it&apos;s settled.
            </Para>
            {onlyEditors}
          </>
        ),
        foot:
          pull || again ? (
            <>
              {pull ? <OutButton href={pull.url}>View the Clash on GitHub</OutButton> : null}
              {again}
            </>
          ) : undefined,
      };
    }
    return {
      art: 'pull',
      title: 'Waiting for Review',
      sub,
      body: (
        <>
          {said}
          {pull ? <PullCard pull={pull} /> : <FileCard view={view} />}
          <Steps at={2} tone="amber" />
          <Para>
            You&apos;re seeing {pull?.byYou ? 'your version' : 'the edited version'}. It matches
            main once {number} merges, and goes back to main&apos;s version if it&apos;s closed.
          </Para>
          {askSignIn}
          {onlyEditors}
        </>
      ),
      foot:
        pull || again ? (
          <>
            {pull ? <OutButton href={pull.url}>View Pull Request</OutButton> : null}
            {again}
            {again && pull ? <Hint>More changes update {number}, not a new one.</Hint> : null}
          </>
        ) : undefined,
    };
  }

  // ---------- Locked ----------
  return {
    art: 'github',
    title: 'Kept in GitHub',
    sub,
    body: (
      <>
        {said}
        <FileCard view={view} />
        <Steps at={0} />
        {askSignIn ?? (
          <Para>
            The repository is in charge of this diagram.{' '}
            {view.mayUnlock
              ? 'Unlock it to make a change, then lock it to open a pull request. Comments stay open.'
              : 'It changes by pull request.'}
          </Para>
        )}
        {onlyEditors}
      </>
    ),
    foot: view.mayUnlock ? unlockButton('Unlock to Edit') : undefined,
  };
}
