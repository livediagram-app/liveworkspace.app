'use client';

// The Publish sheet (docs/specs/040-publishing/publishing.md "The Publish panel"): from the right, 460 pixels wide,
// on a desktop and tablet; the phone drawer every editor's panels use on a phone. Titled "Publish <site name>", it
// reads top to bottom as one story: the overview (the home page's picture and the site's state) with a run's
// progress under it, the free address, the custom domain, what gets published, speed, history and the badge, with the
// primary button and Unpublish pinned in the foot. It is a modal dialog: focus moves to its title, stays inside, and
// goes back to what opened it.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HeaderCloseWell } from '@liveworkspace/ui';
import { Button, Portal, Switch, useFocusTrap } from '@livesites/ui';

import { PhoneDrawer } from '@liveworkspace/workbench/components/primitives/PhoneDrawer';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useAuthHrefs } from '@liveworkspace/workbench/components/chrome/auth-routes';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { AddressField, useAddressCheck, type AddressCheck } from './AddressField';
import { setBadgeShown } from './publish-client';
import {
  clearPublishRun,
  closePublish,
  refreshPublishStatus,
  startPublish,
  usePublishState,
  type PublishRun,
} from './publish-store';
import { useChangedSourcesToPublish, usePublishStatus } from './usePublishStatus';
import { ChangedSources } from '@/components/site/connected/ChangedSources';
import { ERROR_WORDS, primaryAddressWords } from './publish-words';
import { CustomDomainSection } from './CustomDomainRow';
import { PublishAddresses } from './PublishAddresses';
import { PublishContents, usePublishBlocked } from './PublishContents';
import { PublishFoot } from './PublishFoot';
import { PublishHistory } from './PublishHistory';
import { PublishOverview } from './PublishOverview';
import { PublishProgress } from './PublishProgress';
import { PublishSpeed } from './PublishSpeed';
import { PanelHeading, Reveal } from './publish-ui';
import { usePublishAction } from './usePublishAction';
import { useShowProblem } from './useShowProblem';

const TITLE_ID = 'publish-sheet-title';

const FIRST_FORM_ID = 'publish-first-form';

type Parts = { body: ReactNode; foot: ReactNode };

export function PublishSheet({ siteName, onUpgrade }: { siteName: string; onUpgrade: () => void }) {
  const phone = useIsMobileViewport();
  const title = `Publish ${siteName.trim() || 'Site'}`;
  return (
    <PublishPanel onUpgrade={onUpgrade}>
      {({ body, foot }) =>
        phone ? (
          <PhoneDrawer name={title} labelledBy={TITLE_ID} onClose={closePublish} layer="modal">
            <div className="flex min-h-0 flex-col" data-publish-sheet="">
              <SheetHeader title={title} />
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5">
                {body}
              </div>
              {foot}
            </div>
          </PhoneDrawer>
        ) : (
          <SideSheet title={title} foot={foot}>
            {body}
          </SideSheet>
        )
      }
    </PublishPanel>
  );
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

function SideSheet({
  title,
  foot,
  children,
}: {
  title: string;
  foot: ReactNode;
  children: ReactNode;
}) {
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
        {foot}
      </section>
    </Portal>
  );
}

function PublishPanel({
  onUpgrade,
  children,
}: {
  onUpgrade: () => void;
  children: (parts: Parts) => ReactNode;
}) {
  const status = usePublishStatus();
  const loadError = usePublishState((s) => s.loadError);
  const loading = usePublishState((s) => s.loading);
  const run = usePublishState((s) => s.run);
  const running = !!run && run.outcome === null;
  const showMe = useShowProblem();
  const blocked = usePublishBlocked();
  // The first publish's name: the suggestion until it is typed over. Checked only while it is being chosen.
  const [typed, setTyped] = useState<string | null>(null);
  const choosing = status?.state === 'never' && status.can.publish;
  const name = typed ?? status?.suggestion ?? '';
  const check = useAddressCheck(choosing ? name : '', null);
  // The run's card stays drawn while it folds away after Dismiss.
  const [lastRun, setLastRun] = useState<PublishRun | null>(run);
  if (run && run !== lastRun) setLastRun(run);

  if (!status) {
    if (loadError) {
      return children({
        body: (
          <div className="flex flex-col items-start gap-3 pt-2">
            <p className="text-slate-700 dark:text-slate-200">{ERROR_WORDS[loadError]}</p>
            {loadError !== 'not_a_site' ? (
              <Button size="sm" variant="secondary" onClick={() => void refreshPublishStatus()}>
                Try Again
              </Button>
            ) : null}
          </div>
        ),
        foot: null,
      });
    }
    return children({ body: <Loading busy={loading} />, foot: null });
  }
  if (!status.can.signedIn) return children({ body: <SignInToPublish />, foot: null });

  const liveUrl = status.state === 'live' ? (status.address?.url ?? null) : null;
  const shownRun = run ?? lastRun;
  const body = (
    <div className="flex flex-col gap-7 pt-1">
      <div>
        <PublishOverview status={status} running={running} />
        <Reveal open={!!run}>
          {shownRun ? (
            <div className="pt-5">
              <PublishProgress
                run={shownRun}
                liveUrl={liveUrl}
                liveLabel={primaryAddressWords(status)}
                onRetry={() => void startPublish()}
                onDismiss={clearPublishRun}
                showMe={showMe}
              />
            </div>
          ) : null}
        </Reveal>
      </div>
      <StateNotice status={status} />
      {status.state === 'never' ? (
        <FirstAddress
          status={status}
          name={name}
          onName={setTyped}
          check={check}
          blocked={blocked}
          running={running}
        />
      ) : (
        <PublishAddresses status={status} />
      )}
      <CustomDomainSection status={status} onUpgrade={onUpgrade} />
      {status.can.publish ? <PublishContents showMe={showMe} /> : null}
      {status.state !== 'never' ? <ChangedSourcesToPublish /> : null}
      {status.liveBuild && status.state !== 'never' ? (
        <PublishSpeed build={status.liveBuild} />
      ) : null}
      {status.state !== 'never' ? (
        <PublishHistory
          history={status.history}
          liveBuildId={status.state === 'live' ? (status.liveBuild?.id ?? null) : null}
          canPublish={status.can.publish && status.state !== 'taken-down'}
          locked={running}
        />
      ) : null}
      {status.state !== 'never' ? <BadgeSetting status={status} /> : null}
    </div>
  );
  const foot = (
    <PublishFoot
      status={status}
      running={running}
      blocked={blocked}
      firstPublish={
        choosing ? { formId: FIRST_FORM_ID, ready: !!name && check.verdict !== 'refused' } : null
      }
    />
  );
  return children({ body, foot });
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

/** Before the first publish: the free address, chosen in its field, which the foot's Publish submits. */
function FirstAddress({
  status,
  name,
  onName,
  check,
  blocked,
  running,
}: {
  status: PublishStatus;
  name: string;
  onName: (name: string) => void;
  check: AddressCheck;
  blocked: boolean;
  running: boolean;
}) {
  return (
    <section aria-labelledby="publish-free-address" className="flex flex-col gap-2.5">
      <PanelHeading id="publish-free-address">Free Address</PanelHeading>
      {status.can.publish ? (
        <form
          id={FIRST_FORM_ID}
          onSubmit={(e) => {
            e.preventDefault();
            if (running || blocked || !name || check.verdict === 'refused') return;
            void startPublish(name);
          }}
        >
          <AddressField
            value={name}
            onChange={onName}
            base={status.freeAddressBase}
            check={check}
            hint="Your site goes live at this address."
          />
        </form>
      ) : (
        <p className="text-sm text-slate-700 dark:text-slate-200">
          This site hasn’t been published yet. Its editors can publish it.
        </p>
      )}
    </section>
  );
}

/** The connected sources a publish would take (docs/specs/050-connected-content "Publishing"). */
function ChangedSourcesToPublish() {
  return <ChangedSources sources={useChangedSourcesToPublish()} />;
}

/** Made with livesites: the badge's switch (Pro may hide it). */
function BadgeSetting({ status }: { status: PublishStatus }) {
  const action = usePublishAction();
  if (!status.can.manage) return null;
  return (
    <section aria-labelledby="publish-badge-heading" className="flex flex-col gap-2.5">
      <PanelHeading id="publish-badge-heading">Badge</PanelHeading>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p id="publish-badge" className="text-sm font-medium text-slate-900 dark:text-slate-100">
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
    </section>
  );
}
