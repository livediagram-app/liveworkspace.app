// Mermaid text as it is found (docs/specs/020-import-export/mermaid.md "What wraps the text"), taken down to the
// diagram's own lines before any dialect reads it: a README's ```mermaid fence, YAML front matter, `%%{init: …}%%`
// directives, and a quoted label or an `id@{ … }` body written over several lines. Pure and linear.

/** The diagram's own text, and the front matter's title. */
export function mermaidSource(text: string): { title?: string; body: string } {
  let body = withoutFence(text.replace(/^\uFEFF/, ''));
  let title: string | undefined;
  const front = /^\s*---[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*---[ \t]*(?:\r?\n|$)/.exec(body);
  if (front) {
    for (const line of front[1]!.split('\n')) {
      const said = /^title:(.*)$/.exec(line.trim())?.[1]!.trim();
      if (!said) continue;
      title = said.replace(/^["']|["']$/g, '');
      break;
    }
    body = body.slice(front[0].length);
  }
  return { ...(title ? { title } : {}), body: withoutDirectives(body) };
}

/** The first line that says anything, past blanks and `%%` comments: a diagram's header. */
export function mermaidHeaderLine(body: string): string {
  for (let at = 0; at < body.length;) {
    const end = body.indexOf('\n', at);
    const line = body.slice(at, end === -1 ? undefined : end).trim();
    if (line && !line.startsWith('%%')) return line;
    if (end === -1) break;
    at = end + 1;
  }
  return '';
}

// A Markdown code fence round the diagram, as a README holds one: the first block's lines alone.
function withoutFence(text: string): string {
  const open = /^\s*(`{3,}|~{3,}|:{3,})[ \t]*(?:\{?\.?mermaid\b[^\n]*|(?=\r?\n))\r?\n/.exec(text);
  if (!open) return text;
  const body = text.slice(open[0].length);
  const close = new RegExp(`^[ \\t]*${open[1]}[ \\t]*\\r?$`, 'm').exec(body);
  return close ? body.slice(0, close.index) : body;
}

// `%%{init: { … }}%%`, on one line or several: Mermaid's own settings, never the diagram.
function withoutDirectives(body: string): string {
  if (!body.includes('%%{')) return body;
  let out = '';
  let at = 0;
  // Whether the text from `at` is still at its line's start: a line of a thousand directives never looks back.
  let fresh = true;
  for (;;) {
    const open = body.indexOf('%%{', at);
    const close = open === -1 ? -1 : body.indexOf('}%%', open + 3);
    if (close === -1) return out + body.slice(at);
    const before = body.slice(at, open);
    const lineStart = before.lastIndexOf('\n') + 1;
    // Only one that opens its line: `%%{` inside a label is the label's.
    const opens = (lineStart > 0 || fresh) && before.slice(lineStart).trim() === '';
    out += body.slice(at, opens ? open : close + 3);
    at = close + 3;
    fresh = false;
  }
}

// How many lines one label or attribute body may run on for before its opener is taken for a stray character.
const OPEN_LINES_MAX = 40;

// `stray`: a quote that closed where no label can end, so its opener was not a label's.
type Open = { quoted: boolean; at: boolean; stray?: true };

// Where a line leaves a quoted label or an `@{` body open. A quote carried in from an earlier line closes a label only
// where a label can end (before a bracket, a `|`, a comma or the line's end); anywhere else the opener was a stray.
function scanOpen(line: string, from: Open): Open {
  let { quoted, at } = from;
  let carried = quoted;
  let labels = quoted;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (c === '"') {
      if (quoted) {
        if (carried && !/^\s*(?:[\])}|/\\,]|$)/.test(line.slice(i + 1, i + 9)))
          return { quoted, at, stray: true };
        carried = false;
        quoted = false;
      } else {
        quoted = true;
        // Only a label's own quote may run on: after a bracket, a `|` or an attribute's `:`.
        labels = /[[({/\\>|:]\s?$/.test(line.slice(Math.max(0, i - 2), i));
      }
    } else if (!quoted) {
      if (c === '%' && line[i + 1] === '%') break;
      if (c === '{' && line[i - 1] === '@') at = true;
      else if (c === '}') at = false;
    }
  }
  return { quoted: quoted && labels, at };
}

/** `lines` with each quoted label and `id@{ … }` body that runs over several of them on one, its breaks kept. */
export function joinOpenLines(lines: readonly string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    let open = scanOpen(line, { quoted: false, at: false });
    if (!open.quoted && !open.at) {
      out.push(line);
      continue;
    }
    let text = line.trimEnd();
    let last = i;
    while (!open.stray && (open.quoted || open.at) && last + 1 < lines.length) {
      if (last - i >= OPEN_LINES_MAX) break;
      last += 1;
      const next = lines[last]!.trim();
      open = scanOpen(next, open);
      text += `\n${next}`;
    }
    if (open.stray || open.quoted || open.at) out.push(line);
    else {
      out.push(text);
      i = last;
    }
  }
  return out;
}
