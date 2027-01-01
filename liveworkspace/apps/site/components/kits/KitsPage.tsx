'use client';

// Start a Project (liveworkspace/docs/specs/010-site/site.md "Start a Project"): a wizard of two steps, Choose a Kit
// (the gallery, its search and categories) and Set It Up (the picked kit's name, role and pieces), then the run's card
// in Set It Up's place once Create is pressed. The step is in the address (`?kit=<id>`, pushed, so Back returns to the
// gallery; `?q=` the search, replaced), each step slides in from its side (motion-safe) with focus on its heading.
// Signed in only: signed out (or as a guest), the page shows as it is and Create signs in first, coming back here.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createIndexClient,
  type IndexClient,
  type KitId,
  type Level,
} from '@liveworkspace/index-client';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideArrowLeft } from '@liveworkspace/icons/lucide';
import { ToastProvider, useToast } from '@liveworkspace/ui/toast';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { signInHref } from '@/lib/accounts';
import { useTelemetryConsent } from '@/lib/explorer/settings';
import { pickDefaultSpace } from '@/lib/explorer/pick-default-space';
import { workspaceToken } from '@/lib/explorer/token';
import { useSession } from '@/lib/session';
import { offeredKit } from './KitCards';
import { KitGallery } from './KitGallery';
import { KitRunCard } from './KitRunCard';
import { KitSetup } from './KitSetup';
import { KIT_CATEGORY_CHOICES, type KitCategoryChoice } from './kit-search';
import { madeParts, removedToast } from './kit-words';
import { useKitRun, type KitTrack } from './useKitRun';

const KITS_PATH = '/kits';
// Whose settings the person's telemetry choice is read from: any app's, since the choice is in the `all` scope.
const CONSENT_SITE = 'livediagram.app';

const BackGlyph = lucideGlyph(lucideArrowLeft, 16);

type KitsPageProps = {
  // The index, handed in by tests.
  client?: Pick<IndexClient, 'startKit' | 'removeKit'>;
  // The run's telemetry, handed in by tests.
  track?: KitTrack;
};

// The address's step and search: `?kit=<id>` (a kit offered here, else the gallery) and `?q=`.
type Address = { kit: KitId | null; q: string; category: KitCategoryChoice };
function readAddress(): Address {
  const params = new URLSearchParams(window.location.search);
  const category = params.get('category') as KitCategoryChoice | null;
  return {
    kit: offeredKit(params.get('kit'))?.id ?? null,
    q: params.get('q') ?? '',
    category: category && KIT_CATEGORY_CHOICES.includes(category) ? category : 'all',
  };
}
function addressOf({ kit, q, category }: Address): string {
  const params = new URLSearchParams();
  if (kit) params.set('kit', kit);
  else {
    if (q) params.set('q', q);
    if (category !== 'all') params.set('category', category);
  }
  const search = params.toString();
  return `${window.location.pathname}${search ? `?${search}` : ''}`;
}

// The page's toast stack (the shared one), which says what Remove Files deleted.
export function KitsPage(props: KitsPageProps) {
  return (
    <ToastProvider>
      <KitsPageInner {...props} />
    </ToastProvider>
  );
}

const STEPS = ['Choose a Kit', 'Set It Up'] as const;

function StepBar({ step, onBack }: { step: 0 | 1; onBack: (() => void) | null }) {
  return (
    <nav aria-label="Steps" className="flex min-h-11 items-center justify-between gap-4">
      {step === 1 && onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="relative -ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-slate-700 transition-colors duration-micro hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-300 dark:hover:text-white"
        >
          <BackGlyph />
          <span className="text-optical-line">Back to Kits</span>
        </button>
      ) : (
        <span />
      )}
      <ol className="flex items-center gap-2 text-sm">
        {STEPS.map((label, i) => {
          const current = i === step;
          const done = i < step;
          return (
            <li key={label} className="flex items-center gap-2">
              {i > 0 ? (
                <span aria-hidden className="h-px w-5 bg-slate-300 sm:w-8 dark:bg-slate-700" />
              ) : null}
              <span aria-current={current ? 'step' : undefined} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors duration-short ${
                    current || done
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                      : 'border border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span className="text-optical-centre">{i + 1}</span>
                </span>
                <span
                  className={`${current ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'} ${current ? '' : 'max-sm:sr-only'}`}
                >
                  {label}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function KitsPageInner({ client: given, track }: KitsPageProps) {
  const client = useMemo(
    () => given ?? createIndexClient({ getToken: workspaceToken, pickSpace: pickDefaultSpace }),
    [given],
  );
  const session = useSession();
  // Signed out, telemetry follows the browser; signed in, the person's choice.
  useTelemetryConsent(
    CONSENT_SITE,
    session.state === 'checking' ? null : session.state === 'in' ? 'account' : 'guest',
  );
  const [address, setAddress] = useState<Address>({ kit: null, q: '', category: 'all' });
  // Which way the last step moved, for its slide; null before any move (the first paint slides nothing).
  const [moved, setMoved] = useState<'forward' | 'back' | null>(null);
  const [name, setName] = useState('');
  const [level, setLevel] = useState<Level>('edit');
  // The pieces turned off, for this run only.
  const [off, setOff] = useState<Set<string>>(() => new Set());
  const heading = useRef<HTMLHeadingElement>(null);
  // The kit in the address now, and whether Set It Up was pushed from the gallery (so Back to Kits is the browser's).
  const shown = useRef<KitId | null>(null);
  const pushed = useRef(false);

  // The address as the page opens, and as Back and Forward move it.
  useEffect(() => {
    const read = (moving: boolean) => {
      const next = readAddress();
      if (moving && next.kit !== shown.current) {
        setMoved(next.kit ? 'forward' : 'back');
        setOff(new Set());
        if (!next.kit) pushed.current = false;
      }
      shown.current = next.kit;
      setAddress(next);
    };
    read(false);
    const onPop = () => read(true);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const kit = offeredKit(address.kit);
  const step: 0 | 1 = kit ? 1 : 0;
  // A step moved to puts focus on its heading.
  useEffect(() => {
    if (moved) heading.current?.focus({ preventScroll: true });
    if (moved) window.scrollTo({ top: 0 });
  }, [step, moved]);

  const chosen = useMemo(
    () => (kit ? { ...kit, parts: kit.parts.filter((p) => !off.has(p.slot)) } : null),
    [kit, off],
  );
  const project = name.trim() || kit?.title || '';
  const toast = useToast();
  const onRemoved = useCallback(
    (run: Parameters<typeof madeParts>[1]) => {
      if (chosen) toast.success(removedToast(madeParts(chosen, run).length, project));
    },
    [chosen, project, toast],
  );
  const runner = useKitRun(client, track, onRemoved);
  const { phase } = runner;

  const go = (next: Address, how: 'push' | 'replace') => {
    window.history[how === 'push' ? 'pushState' : 'replaceState'](null, '', addressOf(next));
    if (next.kit !== shown.current) {
      setMoved(next.kit ? 'forward' : 'back');
      setOff(new Set());
    }
    shown.current = next.kit;
    setAddress(next);
  };
  const pick = (id: KitId) => {
    pushed.current = true;
    go({ ...address, kit: id }, 'push');
  };
  // Back to the gallery: the browser's own Back when Set It Up was pushed from it, else the gallery pushed.
  const back = () => {
    runner.reset();
    if (pushed.current) window.history.back();
    else go({ ...address, kit: null }, 'push');
  };
  // While a run works, there is no going back.
  const busy = phase.kind === 'running' || phase.kind === 'removing';

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 dark:bg-slate-950">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-14">
        <StepBar step={step} onBack={busy ? null : back} />
        <div
          key={step}
          data-kit-step={step + 1}
          className={`mt-6 ${
            moved === 'forward'
              ? 'motion-safe:animate-[kit-step-forward_320ms_cubic-bezier(.16,1,.3,1)]'
              : moved === 'back'
                ? 'motion-safe:animate-[kit-step-back_320ms_cubic-bezier(.16,1,.3,1)]'
                : ''
          }`}
        >
          {kit && chosen ? (
            <>
              <h1
                ref={heading}
                tabIndex={-1}
                className="text-3xl font-semibold tracking-tight text-slate-900 outline-none sm:text-4xl dark:text-white"
              >
                Set It Up
              </h1>
              <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
                Name your project, choose who the connections let in, and turn off any piece you
                don’t need.
              </p>
              <div className="mt-8">
                {phase.kind === 'setup' ? (
                  <KitSetup
                    kit={kit}
                    off={off}
                    onOff={setOff}
                    name={name}
                    onName={setName}
                    level={level}
                    onLevel={setLevel}
                    signedIn={session.state}
                    signInHref={signInHref(`${KITS_PATH}?kit=${kit.id}`)}
                    error={runner.error}
                    onCreate={() =>
                      runner.start({
                        kit: kit.id,
                        level,
                        name: project,
                        ...(off.size ? { pieces: chosen.parts.map((p) => p.slot) } : {}),
                      })
                    }
                  />
                ) : (
                  <KitRunCard
                    kit={chosen}
                    project={project}
                    level={level}
                    phase={phase}
                    error={runner.error}
                    onRetry={runner.retry}
                    onAskRemove={runner.askRemove}
                    onCancelRemove={runner.cancelRemove}
                    onRemove={runner.remove}
                    onReset={() => {
                      setName('');
                      runner.reset();
                      pushed.current = false;
                      go({ kit: null, q: '', category: 'all' }, 'push');
                    }}
                  />
                )}
              </div>
            </>
          ) : (
            <>
              <h1
                ref={heading}
                tabIndex={-1}
                className="text-3xl font-semibold tracking-tight text-slate-900 outline-none sm:text-4xl dark:text-white"
              >
                Start a Project
              </h1>
              <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
                Create a whole project in one go, choose a kit and liveworkspace will create a file
                in each relevant app, all connected together.
              </p>
              <div className="mt-8">
                <KitGallery
                  query={address.q}
                  onQuery={(q) => go({ ...address, q }, 'replace')}
                  category={address.category}
                  onCategory={(category) => go({ ...address, category }, 'replace')}
                  onClear={() => go({ ...address, q: '', category: 'all' }, 'replace')}
                  onPick={pick}
                />
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
