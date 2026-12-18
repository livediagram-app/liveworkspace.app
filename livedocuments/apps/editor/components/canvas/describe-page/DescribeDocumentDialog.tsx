'use client';

// Describe a Document (docs/specs/007-editor/describe-a-document.md "The dialog"): Describe a Page's dialog, its size
// and one height, in three steps. Describe: the words (or pasted notes) with Length, Audience and Tone, then Make
// Outline. Outline: the rows to change, each with Regenerate, the Look on a tab made from the start, what it costs,
// then Build. Build: every page asked for two at a time (useDocumentBuild), Cancel back to the Outline with the pages
// made so far kept. A refusal goes back a step, said in the api's fixed words; the model's own words are never shown.
// The asks and the landing are the host's (DescribeDocumentHost), so this is the dialog alone.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { AiKeyFailure } from '@liveworkspace/ai/key-failure';
import { ASK_BUILT_IN_PER_PERSON_PER_DAY } from '@liveworkspace/ask';
import { AI_CREDIT_COSTS, usesAiCredits } from '@liveworkspace/subscription';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { DescribePrompt } from '@liveworkspace/automations-ui/DescribePrompt';
import { Button, DialogFooter, Select, SparkleIcon, TextInput } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { WorkbenchAiSource } from '@liveworkspace/workbench/components/ai/WorkbenchAiSource';
import {
  DOCUMENT_DRAFT_AUDIENCE_MAX,
  DOCUMENT_DRAFT_PAGES_MAX,
  DOCUMENT_DRAFT_PAGES_MIN,
  DOCUMENT_DRAFT_SOURCE_MAX,
  DOCUMENT_DRAFT_TONES,
  type DocumentDraftInput,
  type DocumentDraftKind,
  type DocumentDraftTone,
  type DocumentPageDraft,
  type DraftOutline,
  type DraftOutlineRow,
} from '@livedocuments/api-schema';
import { PageDraftRefusal } from '@/lib/api/page-drafts';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { DESCRIBE_BODY_SWITCHED, DESCRIBE_PAGE_SLOW_MS } from './DescribePageDialog';
import { describeDocumentHeroArt } from './DescribeDocumentHeroArt';
import { DescribeBuildList } from './DescribeBuildList';
import { DescribeOutline, FIELD_SELECT } from './DescribeOutline';
import {
  buildLabel,
  DESCRIBE_DOCUMENT_LINE,
  DESCRIBE_DOCUMENT_SAID,
  DESCRIBE_DOCUMENT_WORDS,
} from './describe-document-words';
import { useDocumentBuild, type AskPage } from './useDocumentBuild';

/** What the dialog asks of its host: each step of the api, and landing the pages as one edit. Each rejects with a
 *  PageDraftRefusal for the api's refusals, anything else for a failure. */
export type DescribeDocumentAsks = {
  outline: (input: DocumentDraftInput, signal: AbortSignal) => Promise<DraftOutline>;
  row: (
    input: DocumentDraftInput,
    outline: DraftOutline,
    index: number,
    signal: AbortSignal,
  ) => Promise<DraftOutlineRow>;
  page: AskPage;
  // True once the pages are on the tab; false when they could not land (a lock, a change of kind, no room).
  land: (outline: DraftOutline, pages: DocumentPageDraft[]) => Promise<boolean>;
};

type Step = 'describe' | 'outline' | 'build';

const TONE_NAMES: Record<DocumentDraftTone, string> = {
  auto: 'Auto',
  formal: 'Formal',
  neutral: 'Neutral',
  friendly: 'Friendly',
  bold: 'Bold',
};

const LENGTHS = Array.from(
  { length: DOCUMENT_DRAFT_PAGES_MAX - DOCUMENT_DRAFT_PAGES_MIN + 1 },
  (_, i) => DOCUMENT_DRAFT_PAGES_MIN + i,
);

const FIELD_LABEL = 'text-[12px] font-medium text-slate-600 dark:text-slate-300';

/** What the build costs, in the source line's words: a step a page. */
export const buildAllowance = (pages: number) =>
  pages === 0
    ? 'Every page is made: building again asks AI for nothing.'
    : proOn()
      ? usesAiCredits(AI_CREDIT_COSTS.pageDraft * pages)
      : `Uses ${pages} of your ${ASK_BUILT_IN_PER_PERSON_PER_DAY} built-in AI questions a day.`;

export function DescribeDocumentDialog({
  kind,
  asks,
  showLook,
  room,
  switcher = null,
  prompt: opening = '',
  auto = false,
  onClose,
}: {
  kind: DocumentDraftKind;
  asks: DescribeDocumentAsks;
  // A tab made from the start takes the outline's Look.
  showLook: boolean;
  // How many more pages the tab holds: a longer outline cannot be built.
  room: number;
  switcher?: ReactNode;
  // The words it opens with (another app's Send To); and `auto`, Make Outline then Build without a press.
  prompt?: string;
  auto?: boolean;
  onClose: () => void;
}) {
  const words = DESCRIBE_DOCUMENT_WORDS[kind];
  const [step, setStep] = useState<Step>('describe');
  const [text, setText] = useState(opening);
  const [pages, setPages] = useState<number | null>(null);
  const [audience, setAudience] = useState('');
  const [tone, setTone] = useState<DocumentDraftTone>('auto');
  const [outline, setOutline] = useState<DraftOutline | null>(null);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [regenerating, setRegenerating] = useState<number | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [keyFailure, setKeyFailure] = useState<AiKeyFailure | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const asking = useRef<AbortController | null>(null);
  const titleId = useId();
  const audienceId = useId();
  const { status, build, cancel: cancelBuild, madeOf } = useDocumentBuild(asks.page);
  const prompt = text.trim();
  const input = (): DocumentDraftInput => ({
    prompt,
    pages,
    ...(audience.trim() ? { audience: audience.trim() } : {}),
    ...(tone === 'auto' ? {} : { tone }),
  });

  useEffect(() => {
    box.current?.focus();
    return () => asking.current?.abort();
  }, []);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setSlow(true), DESCRIBE_PAGE_SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [busy]);

  // A step that failed: its refusal in the api's words, a key's failure for the source line, else the dialog's own.
  const failed = (error: unknown) => {
    setKeyFailure(error instanceof PageDraftRefusal ? error.aiKey : null);
    setSaid(error instanceof PageDraftRefusal ? error.message : DESCRIBE_DOCUMENT_SAID.failed);
  };
  const begin = () => {
    asking.current?.abort();
    const controller = new AbortController();
    asking.current = controller;
    setSaid(null);
    setKeyFailure(null);
    return controller.signal;
  };

  const makeOutline = async () => {
    if (!prompt || busy) return;
    const signal = begin();
    setBusy(true);
    try {
      const made = await asks.outline(input(), signal);
      if (signal.aborted) return;
      setOutline(made);
      setStep('outline');
    } catch (error) {
      if (signal.aborted) return;
      failed(error);
      box.current?.focus();
    }
    setBusy(false);
  };

  const regenerate = async (index: number) => {
    if (!outline || regenerating !== null) return;
    const signal = begin();
    setRegenerating(index);
    try {
      const row = await asks.row(input(), outline, index, signal);
      if (signal.aborted) return;
      setOutline((o) => (o ? { ...o, rows: o.rows.map((r, i) => (i === index ? row : r)) } : o));
    } catch (error) {
      if (signal.aborted) return;
      failed(error);
    }
    setRegenerating(null);
  };

  // The outline as built: every row with a title (an empty row is dropped, as is a blank point).
  const builtOutline = (o: DraftOutline): DraftOutline => ({
    ...o,
    title: o.title.trim() || words.title.replace('Describe ', ''),
    rows: o.rows
      .filter((r) => r.title.trim())
      .map((r) => ({
        title: r.title.trim(),
        points: r.points.map((p) => p.trim()).filter(Boolean),
      })),
  });

  const runBuild = async () => {
    if (!outline) return;
    const whole = builtOutline(outline);
    if (whole.rows.length === 0) return;
    if (whole.rows.length > room) {
      setSaid(DESCRIBE_DOCUMENT_SAID.tooMany(room, kind));
      return;
    }
    setOutline(whole);
    setSaid(null);
    setKeyFailure(null);
    setStep('build');
    const end = await build(whole);
    if ('cancelled' in end) {
      setStep('outline');
      return;
    }
    if ('error' in end) {
      failed(end.error);
      setStep('outline');
      return;
    }
    setFinishing(true);
    let landed: boolean;
    try {
      landed = await asks.land(whole, end.pages);
    } catch (error) {
      failed(error);
      setFinishing(false);
      setStep('outline');
      return;
    }
    setFinishing(false);
    if (landed) {
      onClose();
      return;
    }
    setSaid(DESCRIBE_DOCUMENT_SAID.notAdded);
    setStep('outline');
  };

  const close = () => {
    asking.current?.abort();
    cancelBuild();
    onClose();
  };
  // Cancel during the build stops it and goes back to the Outline; elsewhere it closes the dialog.
  const cancel = () => {
    if (step === 'build' && !finishing) {
      cancelBuild();
      return;
    }
    if (step === 'build') return;
    close();
  };

  // A send runs without a press (describe-a-document.md "Another app's Send To"): Make Outline as it opens, then Build
  // once, as soon as the outline is in. A refusal or a Cancel leaves it on the step it reached, as a press would.
  const autoBuild = useRef(auto);
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- a send's run, asked once from outside
    if (auto) void makeOutline();
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the open, once
  }, []);
  useEffect(() => {
    if (!autoBuild.current || step !== 'outline' || !outline) return;
    autoBuild.current = false;
    void runBuild();
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- once, when the outline is in
  }, [step, outline]);

  const built = outline ? builtOutline(outline) : null;
  const rows = built ? built.rows.length : 0;
  // What a build costs is the pages still to make: after a Cancel or a refusal the pages made are kept, not asked again.
  const toMake = built ? rows - madeOf(built) : 0;
  const saidCallout = said ? (
    keyFailure ? (
      <span role="alert" className="sr-only">
        {said}
      </span>
    ) : (
      <Callout tone="warning" size="md" role="alert">
        {said}
      </Callout>
    )
  ) : null;
  const source = (id: string, allowance: string) => (
    <>
      {slow ? (
        <p
          role="status"
          data-describe-document-slow=""
          className="text-[12px] text-slate-500 dark:text-slate-400"
        >
          {DESCRIBE_DOCUMENT_SAID.slow}
        </p>
      ) : null}
      <WorkbenchAiSource id={id} failure={keyFailure} allowance={allowance} />
    </>
  );

  return (
    <Dialog
      open
      onClose={step === 'build' ? () => {} : close}
      titleId={titleId}
      size="xl"
      phoneSheet
    >
      <HeroDialogHeader
        art={describeDocumentHeroArt}
        titleId={titleId}
        title={words.title}
        subtitle={DESCRIBE_DOCUMENT_LINE}
        help={<HelpArticleLink article="describeADocument" variant="header" />}
        onClose={close}
        underHandle
        {...(step === 'outline' ? { onBack: () => setStep('describe') } : {})}
      />
      <div
        data-describe-document-body={step}
        className={`${DESCRIBE_BODY_SWITCHED} overflow-y-auto max-sm:h-auto`}
      >
        {step === 'describe' ? (
          <>
            {switcher}
            <DescribePrompt
              ref={box}
              dataAttr="data-describe-document"
              label={words.title}
              text={text}
              onText={(t) => {
                setText(t);
                setSaid(null);
              }}
              max={DOCUMENT_DRAFT_SOURCE_MAX}
              placeholder={words.placeholder}
              examples={words.examples}
              busy={busy}
              said={said}
              saidOnSource={keyFailure !== null}
              source={(id) => (
                <>
                  <div className="grid grid-cols-[auto_1fr_auto] items-end gap-3 max-sm:grid-cols-2">
                    <label className="flex flex-col gap-1">
                      <span className={FIELD_LABEL}>Length</span>
                      <Select
                        selectClassName={FIELD_SELECT}
                        value={pages === null ? 'auto' : String(pages)}
                        disabled={busy}
                        onChange={(e) =>
                          setPages(e.target.value === 'auto' ? null : Number(e.target.value))
                        }
                      >
                        <option value="auto">Auto</option>
                        {LENGTHS.map((n) => (
                          <option key={n} value={n}>
                            {n} {words.rows}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label className="flex min-w-0 flex-col gap-1 max-sm:col-span-2 max-sm:row-start-2">
                      <span id={audienceId} className={FIELD_LABEL}>
                        Audience
                      </span>
                      <TextInput
                        aria-labelledby={audienceId}
                        value={audience}
                        maxLength={DOCUMENT_DRAFT_AUDIENCE_MAX}
                        readOnly={busy}
                        placeholder="Investors, new starters…"
                        onChange={(e) => setAudience(e.target.value)}
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className={FIELD_LABEL}>Tone</span>
                      <Select
                        selectClassName={FIELD_SELECT}
                        value={tone}
                        disabled={busy}
                        onChange={(e) => setTone(e.target.value as DocumentDraftTone)}
                      >
                        {DOCUMENT_DRAFT_TONES.map((t) => (
                          <option key={t} value={t}>
                            {TONE_NAMES[t]}
                          </option>
                        ))}
                      </Select>
                    </label>
                  </div>
                  {source(id, buildAllowance(1))}
                </>
              )}
              onSubmit={() => void makeOutline()}
            />
          </>
        ) : null}
        {step === 'outline' && outline ? (
          <DescribeOutline
            kind={kind}
            outline={outline}
            onOutline={(o) => {
              setOutline(o);
              setSaid(null);
            }}
            regenerating={regenerating}
            onRegenerate={(i) => void regenerate(i)}
            locked={false}
            showLook={showLook}
            said={saidCallout}
            source={source('describe-document-source', buildAllowance(toMake))}
          />
        ) : null}
        {step === 'build' && outline ? (
          <DescribeBuildList kind={kind} outline={outline} status={status} finishing={finishing} />
        ) : null}
      </div>
      <DialogFooter>
        <Button variant="secondary" size="sm" disabled={finishing} onClick={cancel}>
          Cancel
        </Button>
        {step === 'describe' ? (
          <Button
            variant="primary"
            size="sm"
            busy={busy}
            disabled={!prompt}
            onClick={() => void makeOutline()}
          >
            <SparkleIcon size={14} aria-hidden />
            {busy ? 'Making…' : 'Make Outline'}
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            busy={step === 'build'}
            disabled={step === 'build' || rows === 0 || regenerating !== null}
            onClick={() => void runBuild()}
          >
            <SparkleIcon size={14} aria-hidden />
            {step === 'build' ? 'Building…' : buildLabel(kind, rows)}
          </Button>
        )}
      </DialogFooter>
    </Dialog>
  );
}
