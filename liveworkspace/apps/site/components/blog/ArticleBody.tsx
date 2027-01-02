import type { BrandApp } from '@liveworkspace/brand';
import { inlineParts } from '@/lib/blog/inline';
import type { BlogArticle, BlogBlock, BlogCode, BlogShot, BlogTry } from '@/lib/blog/types';

// A guide's words (liveworkspace/docs/specs/010-site/site.md "The Blog", The guide page): the Short Answer, each
// section's paragraphs, lists, numbered steps, tables, code and before and after pictures, the call to open its board, and Common Questions as
// details that open in place. All of it is in the exported HTML, so it reads with JavaScript off.

const LINK =
  'font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 transition-colors hover:decoration-slate-900 dark:text-white dark:decoration-slate-600 dark:hover:decoration-white';

/** A line's words, its `[words](href)` as links and its backticks as code. */
export function Inline({ text }: { text: string }) {
  return (
    <>
      {inlineParts(text).map((part, i) =>
        part.href ? (
          <a key={i} href={part.href} className={LINK}>
            {part.text}
          </a>
        ) : part.code ? (
          <code
            key={i}
            className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] break-words text-slate-900 dark:bg-slate-800 dark:text-white"
          >
            {part.text}
          </code>
        ) : (
          part.text
        ),
      )}
    </>
  );
}

// The steps' numbers, in the colour of the app the guide leans on most: its 700 in light, its 400 in dark.
const STEP_NUMBER: Record<BrandApp, string> = {
  livediagram: 'bg-sky-700 dark:bg-sky-400',
  liveplanner: 'bg-violet-700 dark:bg-violet-400',
  livedocuments: 'bg-amber-700 dark:bg-amber-400',
  livedesign: 'bg-rose-700 dark:bg-rose-400',
  livehuddle: 'bg-emerald-700 dark:bg-emerald-400',
  liveknowledge: 'bg-lime-700 dark:bg-lime-400',
  livesites: 'bg-cyan-700 dark:bg-cyan-400',
  livemanage: 'bg-[#7d5a00] dark:bg-yellow-400',
};

export const BUTTON =
  'relative inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl forced-edge bg-slate-900 px-5 text-base font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-600 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200';

function TryPanel({ tryIt }: { tryIt: BlogTry }) {
  return (
    <section className="flex flex-col items-stretch justify-between gap-5 rounded-[20px] border border-slate-200 bg-white px-5 py-6 sm:flex-row sm:items-center sm:gap-6 sm:px-7 dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h2 className="text-[1.3rem] leading-[1.25] font-semibold tracking-[-0.015em] text-slate-900 sm:text-[1.45rem] dark:text-white">
          {tryIt.title}
        </h2>
        <p className="mt-1">{tryIt.body}</p>
      </div>
      <a href={tryIt.href} className={BUTTON}>
        {tryIt.action}
      </a>
    </section>
  );
}

// The longest word of code kept on one line; a longer one, such as an address, may break where it must.
const WHOLE_WORD = 24;

// Lines wrap, so nothing is out of sight on a phone. What wraps hangs two characters in from its own line's start, so
// it never reads as a new command, and an option such as `--level` is not split at its hyphens. What is copied is
// still the code as written.
function CodeLine({ line, last }: { line: string; last: boolean }) {
  const hang = `${line.length - line.trimStart().length + 2}ch`;
  return (
    <span className="block min-h-[1lh]" style={{ paddingLeft: hang, textIndent: `-${hang}` }}>
      {line.split(/( +)/).map((word, i) =>
        word.includes('-') && word.length <= WHOLE_WORD ? (
          <span key={i} className="whitespace-nowrap">
            {word}
          </span>
        ) : (
          word
        ),
      )}
      {last ? null : '\n'}
    </span>
  );
}

function Code({ name, code }: BlogCode) {
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">
      {name ? (
        <p className="border-b border-slate-200 px-4 py-2 font-mono text-[13px] leading-normal break-words text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {name}
        </p>
      ) : null}
      <pre className="px-4 py-3 font-mono text-[13px] leading-[1.65] break-words whitespace-pre-wrap text-slate-900 sm:text-sm sm:leading-[1.65] dark:text-slate-100">
        <code>
          {code.split('\n').map((line, i, lines) => (
            <CodeLine key={i} line={line} last={i === lines.length - 1} />
          ))}
        </code>
      </pre>
    </div>
  );
}

function Shot({
  label,
  shot,
  width,
  height,
}: {
  label: string;
  shot: BlogShot;
  width: number;
  height: number;
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">{label}</p>
      <img
        src={`/blog/${shot.src}`}
        alt={shot.alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        className="h-auto w-full rounded-2xl border border-slate-200 dark:border-slate-800 dark:brightness-[.88]"
      />
    </div>
  );
}

function Block({ block, article }: { block: BlogBlock; article: BlogArticle }) {
  switch (block.kind) {
    case 'p':
      return (
        <p className="mt-3 first:mt-0">
          <Inline text={block.text} />
        </p>
      );
    case 'list':
      return (
        <ul className="mt-4 flex list-disc flex-col gap-2 pl-6 marker:text-slate-400">
          {block.items.map((item) => (
            <li key={item}>
              <Inline text={item} />
            </li>
          ))}
        </ul>
      );
    case 'steps':
      return (
        <ol className="mt-5 flex flex-col gap-6">
          {block.steps.map((step, i) => (
            <li key={step.title} className="grid grid-cols-[40px_1fr] gap-4">
              <span
                aria-hidden
                className={`grid size-10 place-items-center rounded-full text-base font-semibold text-white dark:text-slate-900 ${STEP_NUMBER[article.apps[0]]}`}
              >
                <span className="text-optical-centre">{i + 1}</span>
              </span>
              <div className="min-w-0">
                <h3 className="text-xl leading-[1.3] font-semibold tracking-[-0.015em] text-slate-900 dark:text-white">
                  <span className="sr-only">{`Step ${i + 1}: `}</span>
                  {step.title}
                  {/* The space keeps the time off the title's last word in the Markdown twin. */}
                  {step.minutes ? ' ' : null}
                  {step.minutes ? (
                    <span className="ml-1 text-sm font-normal tracking-normal text-slate-500 dark:text-slate-400">
                      {step.minutes} min
                    </span>
                  ) : null}
                </h3>
                <p className="mt-1">
                  <Inline text={step.body} />
                </p>
                {step.code?.map((code) => (
                  <Code key={code.code} {...code} />
                ))}
              </div>
            </li>
          ))}
        </ol>
      );
    case 'table':
      return (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-base leading-[1.45]">
            <thead>
              <tr>
                {block.head.map((cell) => (
                  <th
                    key={cell}
                    scope="col"
                    className="border-b border-slate-200 py-3.5 pr-3 text-left align-top text-sm font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400"
                  >
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map(([first, ...rest]) => (
                <tr key={first}>
                  <th
                    scope="row"
                    className="border-b border-slate-200 py-3.5 pr-3 text-left align-top font-semibold text-slate-900 dark:border-slate-800 dark:text-white"
                  >
                    <Inline text={first ?? ''} />
                  </th>
                  {rest.map((cell, i) => (
                    <td
                      key={i}
                      className="border-b border-slate-200 py-3.5 pr-3 align-top dark:border-slate-800"
                    >
                      <Inline text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'code':
      return <Code name={block.name} code={block.code} />;
    case 'compare':
      return (
        <figure className="mt-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Shot label="Before" shot={block.before} width={block.width} height={block.height} />
            <Shot label="After" shot={block.after} width={block.width} height={block.height} />
          </div>
          <figcaption className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            <Inline text={block.caption} />
          </figcaption>
        </figure>
      );
    case 'try':
      return <TryPanel tryIt={article.try} />;
  }
}

const H2 =
  'mb-3 text-[1.7rem] leading-[1.15] font-semibold tracking-[-0.02em] text-balance text-slate-900 sm:text-[2rem] dark:text-white';

export function ArticleBody({ article }: { article: BlogArticle }) {
  return (
    <div className="flex min-w-0 flex-col gap-12 text-[17px] leading-[1.7] text-slate-600 sm:text-lg dark:text-slate-300">
      <section
        id="short-answer"
        className="scroll-mt-24 rounded-[20px] bg-slate-100 px-5 py-6 sm:px-7 dark:bg-slate-800/70"
      >
        <h2 className="mb-2 text-[1.3rem] leading-[1.25] font-semibold tracking-[-0.015em] text-slate-900 sm:text-[1.45rem] dark:text-white">
          The Short Answer
        </h2>
        <p>
          <Inline text={article.answer} />
        </p>
      </section>
      {article.sections.map((section) =>
        // A section that is only the call to open the board is the panel alone, with no heading of its own.
        section.blocks.length === 1 && section.blocks[0]!.kind === 'try' ? (
          <TryPanel key={section.id} tryIt={article.try} />
        ) : (
          <section key={section.id} id={section.id} className="scroll-mt-24">
            <h2 className={H2}>{section.title}</h2>
            {section.blocks.map((block, i) => (
              <Block key={i} block={block} article={article} />
            ))}
          </section>
        ),
      )}
      <section id="questions" className="scroll-mt-24">
        <h2 className={H2}>Common Questions</h2>
        {article.faq.map(({ question, answer }, i) => (
          <details
            key={question}
            open={i === 0}
            className="group border-b border-slate-200 py-2 dark:border-slate-800"
          >
            <summary className="relative flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-2 font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-600 dark:text-white [&::-webkit-details-marker]:hidden">
              {question}
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="size-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180 motion-reduce:transition-none"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </summary>
            <p className="pb-3.5">
              <Inline text={answer} />
            </p>
          </details>
        ))}
      </section>
    </div>
  );
}

/** On This Page: the sections a reader can jump to (try-only sections have no heading, so no row). */
export function tocRows(article: BlogArticle): { id: string; title: string }[] {
  return [
    { id: 'short-answer', title: 'The Short Answer' },
    ...article.sections.filter((s) => !(s.blocks.length === 1 && s.blocks[0]!.kind === 'try')),
    { id: 'questions', title: 'Common Questions' },
  ].map(({ id, title }) => ({ id, title }));
}
