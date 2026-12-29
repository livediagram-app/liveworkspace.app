'use client';

// The Publish sheet (docs/specs/040-publishing/publishing.md "The Publish panel"): from the right, 460 pixels wide,
// on a desktop and tablet; the phone drawer every editor's panels use on a phone. Titled "Publish <site name>", it
// holds the run's progress, the first publish's address, the addresses with the custom domain, speed, history, the
// badge and Unpublish. It is a modal dialog: focus moves to its title, stays inside, and goes back to what opened it.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HeaderCloseWell } from '@liveworkspace/ui';
import { Button, Portal, Switch, useFocusTrap } from '@livesites/ui';

import { PhoneDrawer } from '@liveworkspace/workbench/components/primitives/PhoneDrawer';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useAuthHrefs } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { freeAddressLabel, type PublishStatus } from '@livesites/api-schema/publish';
import { AddressField, useAddressCheck } from './AddressField';
import { setBadgeShown, unpublishSite } from './publish-client';
import {
  clearPublishRun,
  closePublish,
  refreshPublishStatus,
  startPublish,
  usePublishState,
} from './publish-store';
import { useChangedSourcesToPublish, usePublishStatus } from './usePublishStatus';
import { ChangedSources } from '@/components/site/connected/ChangedSources';
import { ERROR_WORDS, changesWords } from './publish-words';
import { PublishAddresses } from './PublishAddresses';
import { PublishHistory } from './PublishHistory';
import { PublishProgress } from './PublishProgress';
import { PublishSpeed } from './PublishSpeed';
import { usePublishAction } from './usePublishAction';
import { useShowProblem } from './useShowProblem';

const TITLE_ID = 'publish-sheet-title';

export function PublishSheet({ siteName, onUpgrade }: { siteName: string; onUpgrade: () => void }) {
  const phone = useIsMobileViewport();
  const title = `Publish ${siteName.trim() || 'Site'}`;
  const body = <PublishBody onUpgrade={onUpgrade} />;
  if (phone) {
    return (
      <PhoneDrawer name={title} labelledBy={TITLE_ID} onClose={closePublish} layer="modal">
        <div className="flex min-h-0 flex-col" data-publish-sheet="">
          <SheetHeader title={title} />
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5">{body}</div>
        </div>
      </PhoneDrawer>
    );
  }
  return <SideSheet title={title}>{body}</SideSheet>;
}

function SheetHeader({ title }: { title: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  // The title takes focus as the sheet opens, so a screen reader starts at its name.
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-2 pt-3 sm:px-6 sm:pt-5">
      <h2
        ref={ref}
        id={TITLE_ID}
        tabIndex={-1}
        className="min-w-0 truncate text-xl font-bold text-slate-900 outline-none dark:text-slate-50"
      >
        {title}
      </h2>
      <HeaderCloseWell onClose={closePublish} closeLabel="Close Publish" />
    </div>
  );
}

function SideSheet({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useFocusTrap(ref, true, 'container');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const el = ref.current;
      const focus = document.activeElement;
      // A menu or dialog opened over the sheet takes its own Escape.
      if (el && focus && focus !== document.body && !el.contains(focus)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      closePublish();
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, []);
  return (
    <Portal>
      <div
        aria-hidden
        onPointerDown={(e) => e.stopPropagation()}
        onClick={closePublish}
        className="fixed inset-0 z-[var(--z-modal)] cursor-default bg-slate-900/25 motion-safe:animate-fade-in dark:bg-slate-950/55"
      />
      <section
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
        data-publish-sheet=""
        tabIndex={-1}
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed inset-y-0 right-0 z-[var(--z-modal)] flex w-[460px] max-w-full flex-col bg-white text-sm text-slate-900 shadow-[-12px_0_40px_rgb(15_23_42/0.18)] outline-none motion-safe:animate-view-forward dark:bg-slate-900 dark:text-slate-100 dark:shadow-[-12px_0_40px_rgb(0_0_0/0.5)]"
      >
        <SheetHeader title={title} />
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6">
          {children}
        </div>
      </section>
    </Portal>
  );
}

function PublishBody({ onUpgrade }: { onUpgrade: () => void }) {
  const status = usePublishStatus();
  const loadError = usePublishState((s) => s.loadError);
  const loading = usePublishState((s) => s.loading);
  const run = usePublishState((s) => s.run);
  const running = !!run && run.outcome === null;
  const showMe = useShowProblem();

  if (!status) {
    if (loadError) {
      return (
        <div className="flex flex-col items-start gap-3 pt-2">
          <p className="text-slate-700 dark:text-slate-200">{ERROR_WORDS[loadError]}</p>
          {loadError !== 'not_a_site' ? (
            <Button size="sm" variant="secondary" onClick={() => void refreshPublishStatus()}>
              Try Again
            </Button>
          ) : null}
        </div>
      );
    }
    return <Loading busy={loading} />;
  }
  if (!status.can.signedIn) return <SignInToPublish />;

  const liveUrl = status.state === 'live' ? (status.address?.url ?? null) : null;
  return (
    <div className="flex flex-col gap-5 pt-2">
      {run ? (
        <PublishProgress
          run={run}
          liveUrl={liveUrl}
          onRetry={() => void startPublish()}
          onDismiss={clearPublishRun}
          showMe={showMe}
        />
      ) : null}
      <StateNotice status={status} />
      {status.state === 'never' ? (
        <FirstPublish status={status} running={running} />
      ) : (
        <>
          <PublishAgain status={status} running={running} />
          <ChangedSourcesToPublish />
          <PublishAddresses status={status} onUpgrade={onUpgrade} />
          {status.liveBuild ? <PublishSpeed build={status.liveBuild} /> : null}
          <PublishHistory
            history={status.history}
            liveBuildId={status.state === 'live' ? (status.liveBuild?.id ?? null) : null}
            canPublish={status.can.publish && status.state !== 'taken-down'}
            locked={running}
          />
          <SiteSettings status={status} running={running} />
        </>
      )}
    </div>
  );
}

function Loading({ busy }: { busy: boolean }) {
  return (
    <div role="status" aria-busy={busy} className="flex flex-col gap-3 pt-2" aria-label="Loading">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-16 rounded-xl bg-slate-100 motion-safe:animate-pulse dark:bg-slate-800"
        />
      ))}
    </div>
  );
}

function SignInToPublish() {
  const { signInHref } = useAuthHrefs();
  return (
    <div className="flex flex-col items-start gap-3 pt-2">
      <p className="text-slate-700 dark:text-slate-200">
        Sign in to put this site on the web. It’s free, and the site keeps everything you’ve made.
      </p>
      <a
        href={signInHref}
        className="inline-flex h-9 items-center rounded-md bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-500"
      >
        Sign In to Publish
      </a>
    </div>
  );
}

/** A held or taken-down site says so first, plainly. Skipped pages are listed too. */
function StateNotice({ status }: { status: PublishStatus }) {
  const notices: ReactNode[] = [];
  if (status.state === 'suspended')
    notices.push(
      <Notice key="held" tone="warning">
        This site is on hold while reports about it are reviewed, which usually takes a day.
        Visitors see a holding page meanwhile. You can keep editing.
      </Notice>,
    );
  if (status.state === 'taken-down')
    notices.push(
      <Notice key="down" tone="error">
        This site was taken down for breaking the Acceptable Use rules, and can’t be published.
        Contact support if you think this is a mistake.
      </Notice>,
    );
  if (status.skipped.length > 0)
    notices.push(
      <Notice key="skipped" tone="info">
        {status.skipped.length === 1
          ? `The page ${status.skipped[0]} is left out until its connected content has something in it.`
          : `${status.skipped.length} pages are left out until their connected content has something in them: ${status.skipped.join(', ')}.`}
      </Notice>,
    );
  return notices.length ? <>{notices}</> : null;
}

function Notice({ tone, children }: { tone: 'info' | 'warning' | 'error'; children: ReactNode }) {
  const look = {
    info: 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200',
    warning:
      'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/30 dark:text-amber-100',
    error:
      'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/30 dark:text-red-100',
  }[tone];
  return (
    <p role={tone === 'info' ? undefined : 'status'} className={`rounded-xl border p-3 ${look}`}>
      {children}
    </p>
  );
}

function FirstPublish({ status, running }: { status: PublishStatus; running: boolean }) {
  const [name, setName] = useState(status.suggestion);
  const check = useAddressCheck(name, null);
  if (!status.can.publish)
    return (
      <p className="text-slate-700 dark:text-slate-200">
        This site hasn’t been published yet. Its editors can publish it.
      </p>
    );
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void startPublish(name);
      }}
    >
      <AddressField value={name} onChange={setName} base={status.freeAddressBase} check={check} />
      <p className="text-slate-600 dark:text-slate-300">
        Your site goes live at this address in a few seconds. You can change it later, or connect
        your own domain.
      </p>
      <div>
        <Button type="submit" disabled={running || !name || check.verdict === 'refused'}>
          {running ? 'Publishing' : 'Publish'}
        </Button>
      </div>
    </form>
  );
}

/** The connected sources a publish would take (docs/specs/050-connected-content "Publishing"). */
function ChangedSourcesToPublish() {
  return <ChangedSources sources={useChangedSourcesToPublish()} />;
}

function PublishAgain({ status, running }: { status: PublishStatus; running: boolean }) {
  if (!status.can.publish || status.state === 'taken-down' || status.state === 'suspended')
    return null;
  const changes = status.changes ?? 0;
  const live = status.state === 'live';
  const sentence = !live
    ? 'This site is unpublished. Publishing again puts it back at its address.'
    : changes > 0
      ? `${changesWords(changes)} since the last publish.`
      : 'The live site matches what you see here.';
  const label = running
    ? 'Publishing'
    : !live
      ? 'Publish Again'
      : changes > 0
        ? `Publish ${changes} ${changes === 1 ? 'Change' : 'Changes'}`
        : 'Publish Again';
  return (
    <div className="flex items-center gap-3">
      <p className="min-w-0 flex-1 text-slate-600 dark:text-slate-300">{sentence}</p>
      <Button
        disabled={running}
        variant={live && changes === 0 ? 'secondary' : 'primary'}
        onClick={() => void startPublish()}
      >
        {label}
      </Button>
    </div>
  );
}

/** The badge and Unpublish, at the foot. */
function SiteSettings({ status, running }: { status: PublishStatus; running: boolean }) {
  const action = usePublishAction();
  const [confirming, setConfirming] = useState(false);
  if (!status.can.manage) return null;
  const host = status.address ? freeAddressLabel(status.address.freeUrl) : 'its address';
  return (
    <section
      aria-label="Site settings"
      className="flex flex-col gap-4 border-t border-slate-100 pt-4 dark:border-slate-800"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p id="publish-badge" className="font-medium text-slate-900 dark:text-slate-100">
            Show “Made with livesites”
          </p>
          <p id="publish-badge-note" className="text-xs text-slate-500 dark:text-slate-400">
            {status.badge.canHide
              ? 'A small line at the foot of every page, with a Report link. Takes effect at the next publish.'
              : 'Every page on Free ends with a small “Made with livesites · Report” line. Pro can hide it.'}
          </p>
        </div>
        <Switch
          checked={status.badge.shown}
          disabled={!status.badge.canHide || action.busy !== null}
          labelledBy="publish-badge"
          describedBy="publish-badge-note"
          onChange={(show) => void action.run('badge', (who, d) => setBadgeShown(who, d, show))}
        />
      </div>
      {action.error && action.error.key === 'badge' ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {action.error.message}
        </p>
      ) : null}
      {status.state === 'live' ? (
        confirming ? (
          <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <p className="text-slate-700 dark:text-slate-200">
              Unpublish this site? {host} shows “This site isn’t published” straight away, and its
              address stays yours for 30 days. Publishing again brings it back.
            </p>
            {action.error && action.error.key === 'unpublish' ? (
              <p role="alert" className="text-sm text-red-700 dark:text-red-300">
                {action.error.message}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={action.busy !== null || running}
                onClick={() =>
                  void action
                    .run('unpublish', unpublishSite)
                    .then((ok) => ok && setConfirming(false))
                }
              >
                {action.busy === 'unpublish' ? 'Unpublishing' : 'Unpublish Site'}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setConfirming(false)}>
                Keep It Live
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <Button
              size="sm"
              variant="ghost"
              disabled={running}
              onClick={() => setConfirming(true)}
            >
              Unpublish
            </Button>
          </div>
        )
      ) : null}
    </section>
  );
}
