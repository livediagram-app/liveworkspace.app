// The hover card (extension.md "Live links"): the item's live preview, title, what it is and the person's access,
// who is in it now, the latest change by whom and when, and its comments; Open, In Side Panel and Copy Link. An item
// the person cannot open offers Request Access; signed out, Sign In.
import type { Level } from '@liveworkspace/index-client';
import type { LinkCard } from '../../background/links';
import type { ItemLink } from '../../shared/apps';
import { appNoun } from '../../shared/apps';
import type { ItemView } from '../../shared/types';
import { colourOf, initialsOf } from '../../ui/Avatar';
import { ago } from '../../ui/time';
import { h } from './dom';
import { markElement } from './icons';
import { changeWords } from '../../shared/latest';

export type CardView =
  LinkCard | { state: 'loading'; link: ItemLink } | { state: 'failed'; link: ItemLink };

export type CardActions = {
  open: () => void;
  panel: () => void;
  copy: () => Promise<boolean>;
  signIn: () => void;
  requestAccess: () => Promise<boolean>;
  preview: (item: ItemView) => Promise<string | null>;
};

const ACCESS_WORDS: Record<Level, string> = {
  edit: 'you can edit',
  participate: 'you can comment',
  view: 'you can view',
};
export const accessWords = (level: Level) => ACCESS_WORDS[level] ?? 'shared with you';

/** "6m ago", whatever the shared wording leaves off. */
export const when = (at: number) => {
  const words = ago(at);
  return /ago$|now$/.test(words) ? words : `${words} ago`;
};

const avatar = (name: string) =>
  h(
    'span',
    { class: 'av', style: `background:${colourOf(name)}`, 'aria-hidden': 'true' },
    initialsOf(name),
  );

/** "Sam here", "Sam and Priya here", "3 in a call". */
export function hereWords(people: string[], inCall: boolean): string | null {
  if (!people.length) return null;
  const first = (n: string) => n.split(/\s+/)[0] ?? n;
  if (inCall)
    return people.length === 1
      ? `${first(people[0] as string)} in a call`
      : `${people.length} in a call`;
  if (people.length === 1) return `${first(people[0] as string)} here`;
  if (people.length === 2)
    return `${first(people[0] as string)} and ${first(people[1] as string)} here`;
  return `${people.length} here`;
}

function button(label: string, onClick: (b: HTMLButtonElement) => void, primary = false) {
  const b = h('button', { type: 'button', class: primary ? 'btn primary' : 'btn' }, label);
  b.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onClick(b);
  });
  return b;
}

/** Say what a button did for a moment, then put its label back. */
function flash(b: HTMLButtonElement, words: string) {
  const label = b.textContent;
  b.textContent = words;
  setTimeout(() => (b.textContent = label), 1600);
}

export function renderCard(
  view: CardView,
  scheme: 'light' | 'dark',
  act: CardActions,
): HTMLElement {
  const { link } = view;
  const card = h('div', {
    class: 'card',
    role: 'dialog',
    'aria-label': `${appNoun(link.app)} preview`,
  });

  if (view.state === 'ok') {
    const { item } = view;
    const preview = h('div', { class: 'preview' }, h('div', { class: 'shimmer' }));
    void act.preview(item).then(
      (src) => {
        preview.textContent = '';
        if (src) {
          const img = h('img', { src, alt: `Preview of ${item.title}`, draggable: 'false' });
          img.addEventListener('error', () => img.replaceWith(markElement(item.app, scheme, 40)));
          preview.append(img);
        } else {
          preview.append(markElement(item.app, scheme, 40));
        }
      },
      () => preview.replaceChildren(markElement(item.app, scheme, 40)),
    );
    const here = hereWords(view.people, view.inCall);
    const rows = h('div', { class: 'rows' });
    if (view.latest) {
      const { who, what, at } = view.latest;
      rows.append(
        who
          ? h(
              'div',
              { class: 'row' },
              avatar(who),
              h('span', {}, h('strong', {}, who), ` ${what} · ${when(at)}`),
            )
          : h('div', { class: 'row' }, h('span', {}, `${changeWords(view.latest)} · ${when(at)}`)),
      );
    } else {
      rows.append(h('div', { class: 'row' }, h('span', {}, `Changed ${when(item.updatedAt)}`)));
    }
    if (view.comments > 0)
      rows.append(
        h(
          'div',
          { class: 'row' },
          h('span', { class: 'av count', 'aria-hidden': 'true' }, String(view.comments)),
          `${view.comments} ${view.comments === 1 ? 'comment' : 'comments'}`,
        ),
      );
    card.append(
      preview,
      h(
        'div',
        { class: 'body' },
        h(
          'div',
          { class: 'head' },
          markElement(item.app, scheme, 24),
          h(
            'div',
            { class: 'titles' },
            h('div', { class: 'title' }, item.title),
            h('div', { class: 'sub' }, `${view.noun} · ${accessWords(view.access)}`),
          ),
          here && h('span', { class: 'here' }, h('i', { 'aria-hidden': 'true' }), here),
        ),
        rows,
        h(
          'div',
          { class: 'actions' },
          button('Open', () => act.open(), true),
          button('In Side Panel', () => act.panel()),
          button(
            'Copy Link',
            (b) => void act.copy().then((ok) => flash(b, ok ? 'Copied' : 'Copy Failed')),
          ),
        ),
      ),
    );
    return card;
  }

  // Every other state: the app's mark over a line or two, and one way forward.
  const noun = appNoun(link.app);
  const head = (title: string, sub: string) =>
    h(
      'div',
      { class: 'head' },
      markElement(link.app, scheme, 24),
      h(
        'div',
        { class: 'titles' },
        h('div', { class: 'title' }, title),
        h('div', { class: 'sub' }, sub),
      ),
    );
  const body = h('div', { class: 'body' });
  if (view.state === 'loading') {
    body.append(
      h(
        'div',
        { class: 'head', 'aria-busy': 'true' },
        markElement(link.app, scheme, 24),
        h(
          'div',
          { class: 'titles' },
          h('div', { class: 'line', style: 'width:60%' }),
          h('div', { class: 'line', style: 'width:35%;margin-top:8px' }),
        ),
      ),
    );
    card.append(h('div', { class: 'preview empty' }, h('div', { class: 'shimmer' })), body);
    return card;
  }
  if (view.state === 'signed_out') {
    body.append(
      head(`A liveworkspace ${noun.toLowerCase()}`, 'Sign in to see what it holds'),
      h(
        'div',
        { class: 'actions' },
        button('Sign In', () => act.signIn(), true),
        button('Open', () => act.open()),
      ),
    );
  } else if (view.state === 'denied') {
    body.append(
      head(`A ${noun.toLowerCase()} you can’t open yet`, 'Ask its owner for access'),
      h(
        'div',
        { class: 'actions' },
        button(
          'Request Access',
          (b) => {
            b.disabled = true;
            void act.requestAccess().then((ok) => {
              b.textContent = ok ? 'Access Requested' : 'Try Again';
              b.disabled = ok;
            });
          },
          true,
        ),
        button('Open', () => act.open()),
      ),
    );
  } else {
    body.append(
      head(`A liveworkspace ${noun.toLowerCase()}`, 'Its details didn’t load'),
      h(
        'div',
        { class: 'actions' },
        button('Open', () => act.open(), true),
      ),
    );
  }
  card.append(body);
  return card;
}
