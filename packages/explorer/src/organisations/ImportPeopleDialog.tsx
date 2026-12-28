'use client';

// Import From CSV (liveworkspace/docs/specs/003-accounts/organisations.md "Importing people from a CSV", Work Tracker
// 1788, Thomas's Option 1 "One dialog, three steps"): an organisation's admins add many people from a spreadsheet.
// The file and the two options (both off), then Check File widens the dialog into the report, every word in the
// future tense until Import (owner, 2026-12-13: "Added" isn't true until they confirm), then what was done. On a phone
// it is a bottom sheet. Nothing is saved before Import; Cancel, the close and Escape change nothing.
// Its steps are in import-people/: ChooseStep, ReportStep and DoneStep.

import { useId, useRef, useState } from 'react';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { teamInviteHeroArt } from '@liveworkspace/ui/dialog-hero-art/team-invite';
import { readTextFile } from '@liveworkspace/model-core/read-text-file';
import { teamErrorMessage, type ImportDone, type ImportReport } from '../data/teams';
import { useTeams } from '../teams/context';
import { Dialog } from '../ui/Dialog';
import { ChevronLeftIcon } from '../ui/icons';
import {
  fileSize,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ROWS,
  readPeopleFile,
  splitInto,
} from './csv-import';
import { ChooseStep, ColumnChips } from './import-people/ChooseStep';
import { DoneStep } from './import-people/DoneStep';
import { ReportStep } from './import-people/ReportStep';
import { plural, type Chosen, type Filter } from './import-people/shared';
import { ExplorerHelp } from '../help-articles';

export function ImportPeopleDialog({
  organisation,
  onClose,
  onImported,
  onAudit,
}: {
  organisation: { id: string; name: string };
  onClose: () => void;
  /** People were added: the page reads its teams and people again. */
  onImported: () => void;
  /** View on the done step: the organisation's Audit Log. */
  onAudit: () => void;
}) {
  const { host } = useTeams();
  const titleId = useId();
  const [step, setStep] = useState<'choose' | 'report' | 'done'>('choose');
  const [file, setFile] = useState<Chosen | null>(null);
  const [createMissing, setCreateMissing] = useState(false);
  const [sendEmails, setSendEmails] = useState(false);
  // Teams the report's "Create <Team>" adds with Create Missing Teams off.
  const [alsoCreate, setAlsoCreate] = useState<string[]>([]);
  const [busy, setBusy] = useState<'checking' | 'importing' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [done, setDone] = useState<ImportDone | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const org = organisation.name;
  // Import sends what the report on screen was checked with. A check whose file or options have moved on since (another
  // file dropped, Back) is passed over when it answers, and so is a file read after a newer one was chosen.
  const turn = useRef(0);

  const choose = async (picked: File | undefined) => {
    if (!picked) return;
    const mine = ++turn.current;
    setBusy(null);
    setError(null);
    // Another file's report and teams go once that file is in.
    const taken = (next: Chosen) => {
      setReport(null);
      setAlsoCreate([]);
      setFile(next);
    };
    const base = { name: picked.name, size: picked.size };
    if (picked.size > MAX_IMPORT_BYTES) {
      return taken({
        ...base,
        rows: null,
        meta: fileSize(picked.size),
        problem: (
          <>
            <b>This file is too big.</b> Import a CSV of up to 1 MB, up to 1,000 people at a time.
          </>
        ),
      });
    }
    // One that can't be read (moved or deleted since it was picked, no permission) leaves the file there was.
    const text = await readTextFile(picked).catch(() => null);
    if (mine !== turn.current) return;
    if (text === null)
      return setError(
        `Couldn’t read ${picked.name}. Check it’s still there, then choose it again.`,
      );
    if (text.includes('\u0000')) {
      return taken({
        ...base,
        rows: null,
        meta: fileSize(picked.size),
        problem: (
          <>
            <b>That isn’t a CSV file.</b> Save the spreadsheet as CSV (comma separated), then choose
            it.
          </>
        ),
      });
    }
    const read = readPeopleFile(text);
    if (read.ok) {
      return taken({
        ...base,
        rows: read.rows,
        problem: null,
        meta: `${plural(read.rows.length, 'row', 'rows')} · ${fileSize(picked.size)}`,
      });
    }
    if (read.error === 'empty') {
      return taken({
        ...base,
        rows: null,
        meta: `Headers only · ${fileSize(picked.size)}`,
        problem: (
          <>
            <b>There’s no one in this file.</b> It has the right columns but no rows under them. Add
            one person a row, then choose it again.
          </>
        ),
      });
    }
    if (read.error === 'too_many') {
      return taken({
        ...base,
        rows: null,
        meta: `${plural(read.count, 'row', 'rows')} · ${fileSize(picked.size)}`,
        problem: (
          <>
            <b>Too many rows.</b> This file has <b>{read.count.toLocaleString()} rows</b>. Import up
            to <b>{MAX_IMPORT_ROWS.toLocaleString()}</b> at a time: split it into{' '}
            {splitInto(read.count)} and import each.
          </>
        ),
      });
    }
    taken({
      ...base,
      rows: null,
      meta: fileSize(picked.size),
      problem: (
        <>
          <b>The columns don’t match.</b> The first row must name{' '}
          {read.missing.map((m, i) => (
            <span key={m}>
              {i > 0 ? ' and ' : ''}
              <b>{m}</b>
            </span>
          ))}
          . Columns are matched by name, in any order and any case.
          <ColumnChips missing={read.missing} columns={read.columns} />
        </>
      ),
    });
  };

  const input = (create: string[] = alsoCreate) => ({
    rows: file?.rows ?? [],
    createMissingTeams: createMissing,
    createTeams: create,
    sendEmails,
    fileName: file?.name ?? '',
  });

  const check = async (create: string[] = alsoCreate) => {
    if (!host?.checkPeopleImport || !file?.rows) return;
    const mine = ++turn.current;
    setBusy('checking');
    setError(null);
    const result = await host.checkPeopleImport(organisation.id, input(create));
    if (mine !== turn.current) return;
    setBusy(null);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    setAlsoCreate(create);
    setReport(result.value);
    setStep('report');
  };

  const run = async () => {
    if (!host?.importPeople || !file?.rows) return;
    setBusy('importing');
    setError(null);
    const result = await host.importPeople(organisation.id, input());
    setBusy(null);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    setDone(result.value);
    setStep('done');
    if (result.value.counts.add > 0) onImported();
  };

  // The team counts as asked for once the report shows it: a check that fails leaves Import as the report says.
  const createTeam = (name: string) => void check([...alsoCreate, name]);

  const wide = step === 'report';
  return (
    <Dialog
      onClose={onClose}
      ariaLabel="Import People From CSV"
      titleId={titleId}
      size={wide ? '3xl' : '2xl'}
      phoneSheet={wide ? 'tall' : true}
      closeOnEscape={busy !== 'importing'}
      className="max-h-[calc(100dvh-2rem)] overflow-hidden"
    >
      <div className="flex min-h-0 flex-1 flex-col" data-import-people={step}>
        <HeroDialogHeader
          art={teamInviteHeroArt}
          titleId={titleId}
          title={
            step === 'choose'
              ? 'Import People From CSV'
              : step === 'report'
                ? 'Check the Import'
                : 'Import Done'
          }
          subtitle={
            step === 'choose'
              ? `Add people to ${org}’s teams from a spreadsheet.`
              : step === 'report'
                ? `${file?.name ?? ''} · ${report?.counts.add ? 'Nothing changes until you import.' : 'Nothing will change.'}`
                : (file?.name ?? '')
          }
          help={<ExplorerHelp article="importPeople" />}
          onClose={onClose}
        />
        {step === 'choose' ? (
          <ChooseStep
            org={org}
            file={file}
            busy={busy === 'checking'}
            createMissing={createMissing}
            sendEmails={sendEmails}
            onCreateMissing={(on) => {
              setCreateMissing(on);
              setReport(null);
            }}
            onSendEmails={setSendEmails}
            onFile={(f) => void choose(f)}
          />
        ) : step === 'report' && report ? (
          <ReportStep
            org={org}
            report={report}
            filter={filter}
            onFilter={setFilter}
            createMissing={createMissing}
            sendEmails={sendEmails}
            checking={busy === 'checking'}
            onCreateTeam={createTeam}
          />
        ) : done ? (
          <DoneStep org={org} done={done} fileName={file?.name ?? 'people.csv'} onAudit={onAudit} />
        ) : null}
        {error ? (
          <p role="alert" className="m-0 px-6 pb-3 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </p>
        ) : null}
        <footer className="flex shrink-0 items-center gap-2 border-t border-slate-100 px-5 py-3 dark:border-slate-800">
          {step === 'report' ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                turn.current += 1;
                setBusy(null);
                setStep('choose');
                setFilter('all');
              }}
              disabled={busy === 'importing'}
            >
              <ChevronLeftIcon />
              Back
            </Button>
          ) : null}
          <span className="flex-1" />
          {step === 'done' ? (
            <Button size="sm" onClick={onClose}>
              Done
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={onClose}
                disabled={busy === 'importing'}
              >
                Cancel
              </Button>
              {step === 'choose' ? (
                <Button
                  size="sm"
                  disabled={!file?.rows}
                  busy={busy === 'checking'}
                  onClick={() => void check()}
                >
                  {busy === 'checking' ? 'Checking…' : 'Check File'}
                </Button>
              ) : (
                <Button
                  size="sm"
                  disabled={!report?.counts.add || busy === 'checking'}
                  busy={busy === 'importing'}
                  onClick={() => void run()}
                >
                  {busy === 'importing'
                    ? 'Importing…'
                    : report?.counts.add
                      ? `Import ${plural(report.counts.add, 'Person', 'People')}`
                      : 'Nothing to Import'}
                </Button>
              )}
            </>
          )}
        </footer>
      </div>
    </Dialog>
  );
}
