// People and Ideas layouts, part two (docs/specs/007-editor/pages-mode.md "Layouts"): a user
// persona and shout-outs. Pure builders on the shared kit, laid out in
// proportions of the page's content box so each fits every size and orientation.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';
import { CROSS_ROSE, iconDisc, iconRow, TICK_GREEN } from './page-layout-parts';
import { avatar, card, clamp, eyebrow, rule } from './page-layouts-set-people-parts';

const GOALS = [
  'See the whole week at a glance',
  'Share plans without chasing replies',
  'Spend Fridays on real work, not admin',
] as const;
const PAINS = [
  'Updates scattered across email and chat',
  'Tools her team will not open',
  'Meetings that could have been a note',
] as const;
const TRAITS = [
  ['Confidence with tech', 70],
  ['Time to learn new tools', 25],
] as const;

function persona(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  // A list under its heading: an icon beside each line, the rows sharing the height given.
  const list = (
    x: number,
    y: number,
    w: number,
    h: number,
    title: string,
    lines: readonly string[],
    iconId: string,
    iconColor: string,
  ) => {
    const rowH = (h - u * 9) / lines.length;
    // Roomy rows (a tall page) set their lines a size up.
    const roomy = rowH >= u * 20 && w > u * 40;
    const icon = Math.min(roomy ? u * 8 : u * 6, rowH * 0.5);
    return [
      k.text(x, y, w, u * 7, title, { textSize: 'lg', textBold: true }),
      ...lines.flatMap((line, i) =>
        iconRow(k, x, y + u * 9 + i * rowH + (rowH - icon) / 2 - u, w, icon, iconId, line, {
          iconColor,
          lineH: rowH,
          textSize: roomy ? 'lg' : 'md',
        }),
      ),
    ];
  };
  const traits = (x: number, y: number, w: number) =>
    TRAITS.flatMap(([name, pct], i) => {
      const ty = y + i * u * 13;
      return [
        k.text(x, ty, w, u * 6, name, { textBold: true }),
        k.shape('progress-bar', x, ty + u * 7, w, u * 4, { progress: pct }),
      ];
    });
  const quote = (x: number, y: number, w: number, h: number) =>
    k.shape('speech-bubble', x, y, w, h, {
      label: '“I just need everyone looking at the same plan.”',
      textSize: 'lg',
      textItalic: true,
    });
  const who = (x: number, y: number, w: number) => [
    eyebrow(k, x, y, w, 'USER PERSONA'),
    k.title(x, y + u * 7, w, u * 12, 'Priya Shah'),
    k.text(x, y + u * 20, w, u * 10, '34 · Operations lead · Bristol'),
  ];
  // Wide or not much taller than wide: the person down the left; goals and frustrations side by
  // side, the traits under them.
  if (k.wide || H < W * 1.3) {
    const leftW = W * 0.34;
    const d = Math.min(leftW * 0.6, H * 0.34);
    const x = leftW + u * 8;
    const colGap = u * 6;
    const colW = (W - x - colGap) / 2;
    const traitsY = H - u * 24;
    return [
      avatar(k, 0, 0, d),
      ...who(0, d + u * 4, leftW),
      quote(0, d + u * 37, leftW, H - d - u * 37),
      ...list(x, 0, colW, traitsY - u * 6, 'Goals', GOALS, 'check-circle', TICK_GREEN),
      ...list(
        x + colW + colGap,
        0,
        colW,
        traitsY - u * 6,
        'Frustrations',
        PAINS,
        'alert-triangle',
        CROSS_ROSE,
      ),
      rule(k, x, traitsY - u * 3, W - x, u * 0.6),
      ...traits(x, traitsY, W - x),
    ];
  }
  // Tall: the photo beside who she is, her words, then goals and frustrations and her traits.
  const d = Math.min(W * 0.34, u * 34);
  const x = d + u * 6;
  const quoteY = Math.max(d, u * 28) + u * 6;
  const quoteH = clamp(H * 0.14, u * 18, u * 26);
  const listsY = quoteY + quoteH + u * 6;
  const traitsY = H - u * 24;
  const colGap = u * 6;
  const colW = (W - colGap) / 2;
  return [
    avatar(k, 0, 0, d),
    ...who(x, Math.max(0, (d - u * 30) / 2), W - x),
    quote(0, quoteY, W, quoteH),
    ...list(0, listsY, colW, traitsY - listsY - u * 4, 'Goals', GOALS, 'check-circle', TICK_GREEN),
    ...list(
      colW + colGap,
      listsY,
      colW,
      traitsY - listsY - u * 4,
      'Frustrations',
      PAINS,
      'alert-triangle',
      CROSS_ROSE,
    ),
    ...traits(0, traitsY, W),
  ];
}

const KUDOS = [
  ['To Grace, from Owen', 'Your bug write-ups are so clear they practically fix themselves.'],
  ['To Kofi, from Ines', 'Thank you for covering my launch week. I owe you a cake.'],
  ['To Night Ops, from Hannah', 'Two outages, zero drama. You are heroes.'],
] as const;

function shoutOuts(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Shout-outs', 'October’s thank-yous, from all of us.');
  const avail = H - head.top;
  const gap = u * 4;
  const pad = u * 5;
  const HERO_WORDS = u * 42;
  const reason = 'Stayed late three nights to get the Leeds clinic live, and made it look easy.';
  // The colleague of the month: a photo with an award disc on its corner, the name and why.
  const hero = (x: number, y: number, w: number, h: number, beside: boolean) => {
    // The words under (or beside) the photo: eyebrow, name, role and why, WORDS_H tall.
    const d = beside
      ? Math.min(h - pad * 2, w * 0.36)
      : Math.min(w - pad * 2, h - pad * 2 - u * 4 - HERO_WORDS, u * 40);
    const award = d * 0.36;
    const px = beside ? x + pad : x + (w - d) / 2;
    const py = beside ? y + (h - d) / 2 : y + pad;
    const tx = beside ? px + d + u * 6 : x + pad;
    const tw = beside ? x + w - pad - tx : w - pad * 2;
    const ty = beside ? y + (h - HERO_WORDS) / 2 : py + d + u * 4;
    const align = beside ? {} : ({ textAlignX: 'center' } as const);
    return [
      card(k, x, y, w, h),
      avatar(k, px, py, d),
      ...iconDisc(k, px + d - award * 0.8, py + d - award * 0.9, award, 'award').els,
      { ...eyebrow(k, tx, ty, tw, 'COLLEAGUE OF THE MONTH'), ...align },
      { ...k.title(tx, ty + u * 7, tw, u * 11, 'Femi Adebayo'), ...align },
      k.text(tx, ty + u * 19, tw, u * 6, 'Support lead', align),
      k.text(tx, ty + u * 26, tw, HERO_WORDS - u * 26, reason, align),
    ];
  };
  // A thank-you on a card: a heart, who it is to and from, and what it says.
  const notes = (x: number, y: number, w: number, h: number) => {
    const noteH = (h - gap * (KUDOS.length - 1)) / KUDOS.length;
    const icon = Math.min(u * 8, noteH * 0.4);
    return KUDOS.flatMap(([who, line], i) => {
      const ny = y + i * (noteH + gap);
      const tx = x + pad + icon + u * 4;
      const tw = x + w - pad - tx;
      const top = ny + Math.max(u, (noteH - u * 16) / 2);
      const lineH = Math.min(u * 10, ny + noteH - top - u * 7);
      return [
        card(k, x, ny, w, noteH),
        k.shape('icon', x + pad, top, icon, icon, { iconId: 'heart' }),
        k.text(tx, top, tw, u * 6, who, { textBold: true }),
        k.text(tx, top + u * 6, tw, lineH, line),
      ];
    });
  };
  // Wide or not much taller than wide: the colleague of the month down the left, the notes beside.
  if (k.wide || H < W * 1.3) {
    const heroW = W * 0.46;
    return [
      ...head.els,
      ...hero(0, head.top, heroW, avail, false),
      ...notes(heroW + gap, head.top, W - heroW - gap, avail),
    ];
  }
  const heroH = clamp(avail * 0.42, HERO_WORDS + pad * 2, u * 80);
  const beside = heroH < W * 0.9;
  return [
    ...head.els,
    ...hero(0, head.top, W, heroH, beside),
    ...notes(0, head.top + heroH + gap, W, avail - heroH - gap),
  ];
}

export const buildPersona = (b: LayoutBox) => persona(kit(b));
export const buildShoutOuts = (b: LayoutBox) => shoutOuts(kit(b));
