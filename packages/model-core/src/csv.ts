// CSV read left to right (RFC 4180, leniently), one character at a time: never a backtracking pattern, so no file can
// make it slow. The platform's one reader of a CSV someone hands in: liveworkspace's Import From CSV
// (liveworkspace/docs/specs/003-accounts/organisations.md "Importing people from a CSV") and livedesign's Bulk Create
// (livedesign/docs/specs/007-editor/bulk-create.md "Data").

/**
 * The separator the header row (the first line, quoted fields skipped) holds most of: `,` unless `;` or a tab outnumbers
 * it. Quotes are read as parseCsv reads them: one opens a quoted field only at a field's start (the text's, after a byte
 * order mark, or just after a `,`, `;` or tab, any of which may be the separator), and a doubled one inside it is one
 * quote; one inside a field (`Screen 5"`) is text, so it never hides the rest of the header's separators.
 */
function separatorOf(text: string): string {
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let quoted = false;
  let fieldStart = true;
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch !== '"') continue;
      if (text[i + 1] === '"') i++;
      else quoted = false;
      continue;
    }
    if (ch === '\n' || ch === '\r') break;
    if (ch === '"' && fieldStart) quoted = true;
    else if (ch === ',' || ch === ';' || ch === '\t') counts[ch]++;
    fieldStart = ch === ',' || ch === ';' || ch === '\t';
  }
  const most = Math.max(counts[';'], counts['\t']);
  if (counts[','] >= most) return ',';
  return counts[';'] >= counts['\t'] ? ';' : '\t';
}

/** One record of the file: its cells, and its row number as a spreadsheet counts records (the first is 1). */
export type CsvRecord = { row: number; cells: string[] };

/**
 * The records of a CSV (RFC 4180, leniently): commas between fields (or the semicolons or tabs a header row holds more
 * of, as Excel saves CSV where a comma is the decimal mark), `"` around a field that holds separators, line breaks or
 * doubled quotes, CRLF, LF or CR line ends, and a UTF-8 byte order mark dropped. A quote opens a quoted field only at
 * the field's start; inside one it is text, so a stray quote never runs on over the rows after it. A record of empty
 * cells is left out, though it keeps its number, so a row number is the one the spreadsheet shows. One pass, left to
 * right.
 */
export function parseCsv(text: string): CsvRecord[] {
  const sep = separatorOf(text);
  const records: CsvRecord[] = [];
  let cells: string[] = [];
  let field = '';
  let quoted = false;
  let row = 1;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const endRecord = () => {
    cells.push(field);
    if (cells.some((c) => c.trim() !== '')) records.push({ row, cells });
    cells = [];
    field = '';
    row++;
  };
  for (; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
      continue;
    }
    if (ch === '"' && field === '') {
      quoted = true;
    } else if (ch === sep) {
      cells.push(field);
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      endRecord();
    } else field += ch;
  }
  if (field !== '' || cells.length > 0) endRecord();
  return records;
}
