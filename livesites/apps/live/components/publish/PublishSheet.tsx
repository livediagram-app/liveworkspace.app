'use client';

// The Publish sheet (docs/specs/040-publishing/publishing.md "The Publish panel"): from the right, 460 pixels wide,
// on a desktop and tablet; the phone drawer every editor's panels use on a phone. Titled "Publish <site name>", it
// reads top to bottom as one story: the overview (the home page's picture and the site's state) with a run's
// progress under it, the free address, the custom domain, the site's pictures, what gets published, speed, history and
// the badge, with the primary button and Unpublish pinned in the foot. It is a modal dialog: focus moves to its title,
// stays inside, and goes back to what opened it.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HeaderCloseWell } from '@liveworkspace/ui';
import { Button, Portal, useFocusTrap } from '@livesites/ui';

import { PhoneDrawer } from '@liveworkspace/workbench/components/primitives/PhoneDrawer';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useAuthHrefs } from '@liveworkspace/workbench/components/chrome/auth-routes';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { AddressField, useAddressCheck, type AddressCheck } from './AddressField';
import {
  clearPublishRun,
  closePublish,
  closePublishForm,
  refreshPublishStatus,
  startPublish,
  usePublishState,
  type PublishRun,
} from './publish-store';
import { useChangedSourcesToPublish, usePublishMode, usePublishStatus } from './usePublishStatus';
import { ChangedSources } from '@/components/site/connected/ChangedSources';
import { ERROR_WORDS, finishName, primaryAddressWords } from './publish-words';
import { BuiltWithSetting } from './BuiltWithSetting';
import { CustomDomainSection } from './CustomDomainRow';
import { PublishAddresses } from './PublishAddresses';
import { PublishContents, usePublishBlocked } from './PublishContents';
import { PublishFoot } from './PublishFoot';
import { PublishHistory } from './PublishHistory';
import { PublishOverview } from './PublishOverview';
import { PublishProgress } from './PublishProgress';
import { PublishReader } from './PublishReader';
import { PublishSpeed } from './PublishSpeed';
import { PanelHeading, Reveal } from './publish-ui';
import { SitePictures } from './pictures/SitePictures';
import { PublishOffers } from '../offers/lazy';
import { TIMED_APART, TimedSections } from '../timed/TimedSections';
import { useShowProblem } from './useShowProblem';

const TITLE_ID = 'publish-sheet-title';

const FIRST_FORM_ID = 'publish-first-form';

type Parts = { body: ReactNode; foot: ReactNode };

export function PublishSheet({ siteName, onUpgrade }: { siteName: string; onUpgrade: () => void }) {
  const phone = useIsMobileViewport();
  // To someone who only reads it, the panel is named as its button is, and never says Publish.
  const reader = usePublishMode() === 'read';
  const title = reader ? 'Site Status' : `Publish ${siteName.trim() || 'Site'}`;
  const closeLabel = reader ? 'Close Site Status' : 'Close Publish';
  return (
    <PublishPanel onUpgrade={onUpgrade}>
      {({ body, foot }) =>
        phone ? (
          <PhoneDrawer
            name={title}
            labelledBy={TITLE_ID}
            onClose={closePublish}
            onEscape={closePublishForm}
            layer="modal"
          >
            <div className="flex min-h-0 flex-col" data-publish-sheet="">
              <SheetHeader title={title} closeLabel={closeLabel} />
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5">
                {body}
              </div>
              {foot}
            </div>
          </PhoneDrawer>
        ) : (
          <SideSheet title={title} closeLabel={closeLabel} foot={foot}>
            {body}
          </SideSheet>
        )
      }
    </PublishPanel>
  );
}

function SheetHeader({ title, closeLabel }: { title: string; closeLabel: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  // The title takes focus as the sheet opens, so a screen reader starts at its name, and again when a changed role
  // changes what the panel is (its close button's name follows it), since the control in hand may have gone.
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [closeLabel]);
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
      <HeaderCloseWell onClose={closePublish} closeLabel={closeLabel} />
    </div>
  );
}

function SideSheet({
  title,
  closeLabel,
  foot,
  children,
}: {
  title: string;
  closeLabel: string;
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
      // So does a window beside it (Site Pictures), wherever the focus is: a press on its blank part leaves it nowhere.
      if (document.querySelector('[data-picture-window]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!closePublishForm()) closePublish();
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
        <SheetHeader title={title} closeLabel={closeLabel} />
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
  const mode = usePublishMode();
  const loadError = usePublishState((s) => s.loadError);
  const loading = usePublishState((s) => s.loading);
  const run = usePublishState((s) => s.run);
  const running = !!run && run.outcome === null;
  const showMe = useShowProblem();
  const blocked = usePublishBlocked();
  // A first publish's name, and the one after an old address was released: the suggestion until it is typed over.
  // Checked only while it is being chosen.
  const [typed, setTyped] = useState<string | null>(null);
  const needsAddress =
    status?.state === 'never' || (status?.state === 'unpublished' && !status.address);
  const choosing = needsAddress && mode === 'publish';
  const name = typed ?? status?.suggestion ?? '';
  // Checked and published as it will be kept: a hyphen still being typed at the end is not part of it.
  const chosen = finishName(name);
  const check = useAddressCheck(choosing ? chosen : '', null);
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
  if (mode === 'sign-in') return children({ body: <SignInToPublish />, foot: null });
  if (mode === 'read') return children({ body: <PublishReader status={status} />, foot: null });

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
      {/* The success card carries the free address, Copy Link and Open Site: the section folds while it shows. */}
      <Reveal open={!(run?.outcome === 'done' && status.domain?.state !== 'live')}>
        {needsAddress ? (
          <FirstAddress
            base={status.freeAddressBase}
            name={name}
            onName={setTyped}
            check={check}
            blocked={blocked}
            running={running}
          />
        ) : (
          <PublishAddresses status={status} />
        )}
      </Reveal>
      <CustomDomainSection status={status} onUpgrade={onUpgrade} />
      <SitePictures status={status} />
      <TimedSections status={status} />
      <div className="flex flex-col gap-2.5">
        <PublishContents showMe={showMe} />
        {status.timed?.length ? (
          <p className="text-xs text-pretty text-slate-600 dark:text-slate-300">{TIMED_APART}</p>
        ) : null}
      </div>
      {status.state !== 'never' ? <ChangedSourcesToPublish /> : null}
      {status.state === 'live' && !running ? <PublishOffers status={status} /> : null}
      {status.liveBuild && status.state !== 'never' ? (
        <PublishSpeed build={status.liveBuild} />
      ) : null}
      {status.state !== 'never' ? (
        <PublishHistory
          history={status.history}
          liveBuildId={status.state === 'live' ? (status.liveBuild?.id ?? null) : null}
          // The server refuses a publish or Roll Back on a held or taken-down site.
          canPublish={status.state !== 'taken-down' && status.state !== 'suspended'}
          locked={running}
          timed={status.timed}
        />
      ) : null}
      <BadgeSetting status={status} onUpgrade={onUpgrade} />
    </div>
  );
  const foot = (
    <PublishFoot
      status={status}
      running={running}
      blocked={blocked}
      firstPublish={
        choosing ? { formId: FIRST_FORM_ID, ready: !!chosen && check.verdict !== 'refused' } : null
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

/** Before the first publish, or once the old address was released: the free address, chosen in its field, which the
 *  foot's Publish submits. */
function FirstAddress({
  base,
  name,
  onName,
  check,
  blocked,
  running,
}: {
  base: string;
  name: string;
  onName: (name: string) => void;
  check: AddressCheck;
  blocked: boolean;
  running: boolean;
}) {
  return (
    <section aria-labelledby="publish-free-address" className="flex flex-col gap-2.5">
      <PanelHeading id="publish-free-address">Free Address</PanelHeading>
      <form
        id={FIRST_FORM_ID}
        onSubmit={(e) => {
          e.preventDefault();
          const chosen = finishName(name);
          if (running || blocked || !chosen || check.verdict === 'refused') return;
          void startPublish(chosen);
        }}
      >
        <AddressField
          value={name}
          onChange={onName}
          base={base}
          check={check}
          hint="Your site goes live at this address."
        />
      </form>
    </section>
  );
}

/** The connected sources a publish would take (docs/specs/050-connected-content "Publishing"). */
function ChangedSourcesToPublish() {
  return <ChangedSources sources={useChangedSourcesToPublish()} />;
}

/** Built with livesites: the line's switch (Pro may hide it), the same setting as the Footer group's. */
function BadgeSetting({ status, onUpgrade }: { status: PublishStatus; onUpgrade: () => void }) {
  if (!status.can.manage) return null;
  return (
    <section aria-labelledby="publish-badge-heading" className="flex flex-col gap-2.5">
      <PanelHeading id="publish-badge-heading">Built with livesites</PanelHeading>
      <BuiltWithSetting status={status} idPrefix="publish" onUpgrade={onUpgrade} />
    </section>
  );
}
