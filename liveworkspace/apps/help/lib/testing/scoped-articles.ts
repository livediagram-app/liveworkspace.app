import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { articlePath, SCOPE_WORDS, type HelpScope } from '@liveworkspace/help-registry';
import { articlesFor, categoriesFor } from '@liveworkspace/help-registry/catalogue';
import { figureShowsIn } from '@liveworkspace/help-site/components/Figure';
import { SCOPE } from '@/lib/scope.generated';

// What a suite reading the article tree sees of one scope (liveworkspace/docs/specs/017-help/help-centre.md "Articles
// and the apps they apply to"). The one help centre holds every app's articles under app/, so an edition's suites
// (editions/<app>/tests, run with the scope set to that app, vitest.config.ts) read only the pages that scope shows:
// its articles' page.mdx, the landings of its categories, and the pages every scope has (the home, contact, the
// features index). A page read for a scope drops the other apps' notes (<AppNote app="...">), so a check against one
// app's editor never reads another app's words. `scope` defaults to the vitest project's scope.

/** The help centre's app/ folder, absolute. */
export const APP_DIR = fileURLToPath(new URL('../../app', import.meta.url));

/** Every page file under app/ (`<path>/page.mdx`, `<path>/page.tsx`, the home's `page.tsx`), relative, sorted. */
export function allPageFiles(): string[] {
  return readdirSync(APP_DIR, { recursive: true })
    .map((p) => String(p).replaceAll('\\', '/'))
    .filter((p) => p === 'page.tsx' || p.endsWith('/page.mdx') || p.endsWith('/page.tsx'))
    .sort();
}

/** An article's page file, relative to app/. */
export const articleFile = (article: { categorySlug: string; slug: string }) =>
  `${articlePath(article)}/page.mdx`;

/** The page.mdx files of the articles `scope` shows, in its reading order. */
export function scopedArticleFiles(scope: HelpScope = SCOPE): string[] {
  return articlesFor(scope).map(articleFile);
}

/** The page.tsx files `scope` shows: the landings of its categories, and every page.tsx that is no category's
 *  landing (the home, contact, features, a moved page's stub), which every scope serves. */
export function scopedLandingFiles(scope: HelpScope = SCOPE): string[] {
  const every = new Set(categoriesFor('all').map((c) => c.slug));
  const shown = new Set(categoriesFor(scope).map((c) => c.slug));
  return allPageFiles()
    .filter((f) => f.endsWith('page.tsx'))
    .filter((f) => {
      const dir = f === 'page.tsx' ? '' : f.slice(0, -'/page.tsx'.length);
      return !every.has(dir) || shown.has(dir);
    });
}

/** Every page file `scope` shows: its articles, then its landings and fixed pages. */
export function scopedPageFiles(scope: HelpScope = SCOPE): string[] {
  return [
    ...scopedArticleFiles(scope).filter((f) => existsSync(`${APP_DIR}/${f}`)),
    ...scopedLandingFiles(scope),
  ];
}

const NOTE = /<AppNote\b([^>]*)>([\s\S]*?)<\/AppNote>/g;
const APP_IDS = /live(?:diagram|planner|documents|design|huddle|knowledge|sites|people)/g;

const FIGURE = /<Figure\b[^>]*?\bapp="([^"]*)"[^>]*>[\s\S]*?<\/Figure>/g;

/** `source` as `scope` reads it: every <AppNote> for other apps only removed (All Apps keeps them all), and every
 *  <Figure app="..."> variant the scope does not show (figureShowsIn: an app's variant only in its help, `all` only
 *  under All Apps). */
export function forScope(source: string, scope: HelpScope = SCOPE): string {
  const figures = source.replace(FIGURE, (figure, app: string) =>
    figureShowsIn(app, scope) ? figure : '',
  );
  if (scope === 'all') return figures;
  return scopeWords(
    figures.replace(NOTE, (note, attrs: string) =>
      ((attrs.match(APP_IDS) ?? []) as string[]).includes(scope) ? note : '',
    ),
    scope,
  );
}

/** A JSX value as the text it renders: code as `code`, a link as [text](href), any other tag dropped. */
function jsxText(value: string): string {
  return withoutTags(
    value
      .replace(/^<>|<\/>$/g, '')
      .replace(/<code>([\s\S]*?)<\/code>/g, '`$1`')
      .replace(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, '[$2]($1)'),
  );
}

/** `text` with every tag dropped: each `<` up to the next `>` (an empty `<>` stays), and a `<` with no `>` after it
 *  to the end, so no piece of a tag is left. A scan to each next `>`, not `/<[^>]+>/g`, which left an unclosed
 *  `<script` whole and ran from each `<` to the end of a text with no `>`. */
function withoutTags(text: string): string {
  let out = '';
  let from = 0;
  for (let lt = text.indexOf('<'); lt !== -1; lt = text.indexOf('<', lt + 1)) {
    const gt = text.indexOf('>', lt + 1);
    if (gt === lt + 1) continue;
    out += text.slice(from, lt);
    if (gt === -1) return out;
    from = gt + 1;
    lt = gt;
  }
  return out + text.slice(from);
}

/** Each `<Per … />` in `source`, with its attributes, read with its JSX values whole (a value may hold tags). */
function perTags(source: string): { start: number; end: number; values: Record<string, string> }[] {
  const tags: { start: number; end: number; values: Record<string, string> }[] = [];
  for (let at = source.indexOf('<Per'); at >= 0; at = source.indexOf('<Per', at + 1)) {
    if (/\w/.test(source[at + 4] ?? '')) continue;
    const values: Record<string, string> = {};
    let i = at + 4;
    for (;;) {
      while (/\s/.test(source[i] ?? '')) i++;
      if (source.startsWith('/>', i)) {
        tags.push({ start: at, end: i + 2, values });
        break;
      }
      const name = /^\w+/.exec(source.slice(i))?.[0];
      if (!name) throw new Error(`[help] unreadable <Per> at ${at}`);
      i += name.length;
      if (source[i] !== '=') {
        values[name] = 'true';
        continue;
      }
      i++;
      const quote = source[i];
      if (quote === '"' || quote === "'") {
        const close = source.indexOf(quote, i + 1);
        values[name] = source.slice(i + 1, close);
        i = close + 1;
      } else if (source[i] === '{') {
        let depth = 0;
        const from = i;
        for (; i < source.length; i++) {
          if (source[i] === '{') depth++;
          else if (source[i] === '}' && --depth === 0) break;
        }
        values[name] = jsxText(source.slice(from + 1, i).trim());
        i++;
      } else throw new Error(`[help] unreadable <Per> value at ${i}`);
    }
  }
  return tags;
}

/** A Per's text for `scope`: the app's own value, else `all`, else the apps' values as a list. */
function perText(values: Record<string, string>, scope: HelpScope): string {
  const own = scope === 'all' ? undefined : values[scope];
  if (own !== undefined) return own;
  if (values.all !== undefined) return values.all;
  const words = [
    ...new Set(
      Object.entries(values)
        .filter(([k]) => k.startsWith('live'))
        .map(([, v]) => v),
    ),
  ];
  const join = values.join === 'and' ? 'and' : 'or';
  return words.length <= 1
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} ${join} ${words[words.length - 1]}`;
}

// The innermost tag first (its body holds no other), so tags nested in one another resolve from the inside out.
const INLINE_FOR =
  /<(ForApps|NotFor)\s+app="([^"]*)"\s*>((?:(?!<(?:ForApps|NotFor)\b)[\s\S])*?)<\/\1>/g;

/** `source` with its `<Cli />`, `<Per … />`, `<ForApps>` and `<NotFor>` as `scope` reads them (ScopeWords and
 *  ForApps in @liveworkspace/help-site): the app's command as code; a Per's word for the app, else its `all`, else
 *  the apps' words as a list; inline app text kept for the apps it is for (all of it under All Apps). */
export function scopeWords(source: string, scope: HelpScope = SCOPE): string {
  let out = '';
  let from = 0;
  for (const tag of perTags(source)) {
    out += source.slice(from, tag.start) + perText(tag.values, scope);
    from = tag.end;
  }
  out += source.slice(from);
  out = out.replace(/<Cli\s*\/>/g, `\`${SCOPE_WORDS[scope].cli}\``);
  for (let before = ''; before !== out;) {
    before = out;
    out = out.replace(INLINE_FOR, (_, kind: string, apps: string, body: string) => {
      if (scope === 'all') return body;
      const named = apps.split(',').map((a) => a.trim());
      return named.includes(scope) === (kind === 'ForApps') ? body : '';
    });
  }
  return out;
}

/** A page file's source (relative to app/) as `scope` reads it. */
export function readScoped(file: string, scope: HelpScope = SCOPE): string {
  return forScope(readFileSync(`${APP_DIR}/${file}`, 'utf8'), scope);
}

/** The articles `scope` shows, each with its file (relative), its absolute path and its source as the scope reads it. */
export function scopedArticleSources(
  scope: HelpScope = SCOPE,
): { file: string; path: string; source: string }[] {
  return scopedArticleFiles(scope)
    .filter((file) => existsSync(`${APP_DIR}/${file}`))
    .map((file) => ({ file, path: `${APP_DIR}/${file}`, source: readScoped(file, scope) }));
}

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** `source` with its <Noun />, <AppName />, <Cli /> and <Per> written out as `scope`'s words (ScopeWords in @liveworkspace/help-site),
 *  so a check against an editor's strings reads **Sync <Noun capital />** as the label the reader looks for. */
export function inScopeWords(source: string, scope: HelpScope = SCOPE): string {
  const words = SCOPE_WORDS[scope];
  const named = source
    .replace(/<Noun\b([^>]*?)\s*\/>/g, (_, attrs: string) => {
      const word = /\bplural\b/.test(attrs) ? words.nouns : words.noun;
      return /\bcapital\b/.test(attrs) ? capitalised(word) : word;
    })
    .replace(/<AppName\s*\/>/g, words.name);
  return scopeWords(named, scope);
}
