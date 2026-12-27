'use client';

// The grid's clipboard (docs/specs/029-sheets/sheet.md "Clipboard"): copy and cut put the selection on the
// clipboard as the sheet's own cells, tab-separated text and an HTML table; paste reads the sheet's own cells
// (formulas shifted, or a cut moved with every reference following), else an HTML table, else text. The last copy
// is also kept here, for Paste Values Only and Paste Formatting Only and for browsers that drop custom types.
import { useMemo } from 'react';
import {
  SHEET_CLIP_TYPE,
  clipFromRange,
  clipToHtml,
  clipToTsv,
  cutLandsUnseen,
  pasteClip,
  pasteCut,
  pasteExternal,
  readPastedHtml,
  parsePastedText,
  type PasteMode,
  type PasteResult,
  type SheetClip,
} from '@liveplanner/sheets';
import { track } from '@/lib/telemetry';
import { useSheetController, type SheetController } from './sheet-controller';

export const CUT_LEFT_OUT =
  'The cut cells would land on rows the filter leaves out: turn the filter off to paste them here';

export const CLIPBOARD_CLOSED =
  'The browser did not let this page read the clipboard: paste with Ctrl+V (⌘V on a Mac)';
export const NO_FORMATS_COPIED = 'Copy cells from a sheet first, then paste their formatting';

// The clipboard's text, null when the browser keeps it from the page.
async function clipboardText(): Promise<string | null> {
  try {
    return (await navigator.clipboard?.readText?.()) ?? null;
  } catch {
    return null;
  }
}

let lastClip: SheetClip | null = null;
// A cut once it has been pasted. Its cells have moved, but the clipboard still carries it, cut and all: pasted again
// as a cut, it moved the now empty source over the cells under the new selection and erased them. A second paste
// lands what was cut as a copy.
let spentCut: string | null = null;

export function lastSheetClip(): SheetClip | null {
  return lastClip;
}

// Whether the paste landed: false for one with nothing to do, or one the sheet refused (a limit, a cell's rule).
function apply(c: SheetController, result: PasteResult | null, cut = false): boolean {
  if (!result) return false;
  // One change, one undo step, however many sheets it reaches (a cut whose cells other sheets' formulas read).
  if (!c.writeAll(result.edits, 'Paste')) return false;
  const r = result.range;
  c.setSelection({ ranges: [r], active: { r: r.r1, c: r.c1 }, anchor: { r: r.r1, c: r.c1 } });
  if (result.truncated || cut)
    c.toast('A sheet holds up to 10,000 rows and 200 columns: the paste was cut there');
  return true;
}

export function useSheetClipboard() {
  const c = useSheetController();
  return useMemo(() => {
    const primary = () => {
      const ranges = c.selectionNow().ranges;
      return ranges[ranges.length - 1]!;
    };
    const copy = (e: React.ClipboardEvent<HTMLElement> | null, cut: boolean) => {
      const range = primary();
      const clip = clipFromRange(c.workbook, c.sheet.id, range, cut, c.filtered);
      if (!clip) return;
      lastClip = clip;
      spentCut = null;
      if (e) {
        e.preventDefault();
        e.clipboardData.setData('text/plain', clipToTsv(clip.values));
        e.clipboardData.setData('text/html', clipToHtml(clip));
        try {
          e.clipboardData.setData(SHEET_CLIP_TYPE, JSON.stringify(clip));
        } catch {
          // A browser that refuses a custom type still has the plain and HTML forms, and lastClip.
        }
      }
      c.setMarquee({ range, cut });
      const n = clip.rows * clip.cols;
      c.announce(`${cut ? 'Cut' : 'Copied'} ${n} cell${n === 1 ? '' : 's'}`);
    };

    const external = (rows: Parameters<typeof pasteExternal>[3], mode: PasteMode) =>
      pasteExternal(c.workbook, c.sheet.id, primary(), rows, mode, Math.random, c.filtered);

    const pasteOwn = (clip: SheetClip, mode: PasteMode) => {
      const at = primary();
      // A cut moves only within its tab: from another tab or project its cells cannot be cleared from here, so it
      // lands as a copy (pasteCut found no source and the paste did nothing).
      if (clip.cut && mode === 'all' && c.workbook.sheet(clip.from.sheetId)) {
        const to = { r: at.r1, c: at.c1 };
        if (cutLandsUnseen(c.workbook, c.sheet.id, to, clip, c.filtered))
          return c.toast(CUT_LEFT_OUT);
        // Refused, nothing moved: the cut still stands, to paste where it fits.
        if (!apply(c, pasteCut(c.workbook, c.sheet.id, to, clip))) return;
        spentCut = JSON.stringify(clip);
        lastClip = null;
        c.setMarquee(null);
      } else {
        apply(c, pasteClip(c.workbook, c.sheet.id, at, clip, mode, Math.random, c.filtered));
      }
    };

    const paste = (data: DataTransfer, mode: PasteMode) => {
      if (!c.canEdit) return;
      const own = data.getData(SHEET_CLIP_TYPE);
      const text = data.getData('text/plain');
      const html = data.getData('text/html');
      // Nothing readable (an image, files): nothing changes.
      if (!own && !text && !html) return;
      track('Sheet', 'Changed', 'Paste');
      let clip: SheetClip | null = null;
      if (own) {
        try {
          clip = JSON.parse(own) as SheetClip;
        } catch {
          clip = null;
        }
      }
      if (clip?.cut && own === spentCut) {
        const { cut: _spent, ...asCopy } = clip;
        clip = asCopy;
      }
      if (!clip && lastClip && text === clipToTsv(lastClip.values)) clip = lastClip;
      if (clip && clip.v === 1) return pasteOwn(clip, mode);
      const fromHtml = html ? readPastedHtml(html) : null;
      if (fromHtml) return void apply(c, external(fromHtml, mode));
      if (!text) return;
      const parsed = parsePastedText(text);
      apply(c, external(parsed.rows, mode), parsed.truncated);
    };

    return {
      onCopy: (e: React.ClipboardEvent<HTMLElement>) => {
        if (c.editing) return;
        copy(e, false);
      },
      onCut: (e: React.ClipboardEvent<HTMLElement>) => {
        if (c.editing) return;
        if (!c.canEdit) return copy(e, false);
        copy(e, true);
      },
      onPaste: (e: React.ClipboardEvent<HTMLElement>) => {
        if (c.editing) return;
        e.preventDefault();
        paste(e.clipboardData, 'all');
      },
      copyNow: (cut: boolean) => {
        copy(null, cut);
        if (lastClip)
          void navigator.clipboard?.writeText?.(clipToTsv(lastClip.values)).catch(() => {});
      },
      // Paste Values Only (Ctrl/⌘+Shift+V, the cell menu) and Paste Formatting Only (the cell menu).
      async pasteSpecial(mode: 'values' | 'formats') {
        if (!c.canEdit) return;
        const text = await clipboardText();
        if (lastClip && (!text || text === clipToTsv(lastClip.values)))
          return pasteOwn(lastClip, mode);
        if (text === null) return c.toast(CLIPBOARD_CLOSED);
        if (mode === 'formats') return c.toast(NO_FORMATS_COPIED);
        if (!text) return;
        const parsed = parsePastedText(text);
        apply(c, external(parsed.rows, 'values'), parsed.truncated);
      },
      async pasteNow() {
        if (!c.canEdit) return;
        const text = await clipboardText();
        if (lastClip && (!text || text === clipToTsv(lastClip.values)))
          return pasteOwn(lastClip, 'all');
        if (text === null) return c.toast(CLIPBOARD_CLOSED);
        if (!text) return;
        const parsed = parsePastedText(text);
        apply(c, external(parsed.rows, 'all'), parsed.truncated);
      },
    };
  }, [c]);
}
