'use client';

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { isTypingTarget } from '@liveworkspace/workbench/lib/typing-target';
import dynamic from 'next/dynamic';
import { Glyph, HoverCard, lucideGlyph } from '@livehuddle/ui';
import {
  lucideCircleDot,
  lucideDroplet,
  lucideHand,
  lucideMessageCircle,
  lucidePartyPopper,
  lucideScissors,
  lucideUser,
} from '@liveworkspace/icons/lucide';
import { TOOLBAR_TRIGGER_TONE } from '@liveworkspace/workbench/components/palette/PaletteDropdown';
import {
  StripPopover,
  useStripPopover,
} from '@liveworkspace/workbench/components/palette/ToolbarStripPopover';
import { useBarLabels } from '@liveworkspace/workbench/components/palette/useBarLabels';
import {
  STRIP_RAIL_GIVES,
  useStripCrowding,
} from '@liveworkspace/workbench/components/palette/useStripCrowded';
import {
  editorViewportOf,
  watchEditorViewport,
} from '@liveworkspace/workbench/lib/editor-viewport';
import {
  cornerCardClear,
  CORNER_CARD_EVENT,
  menuNaturalRight,
  STRIP_SIDE_SPACE_PX,
} from '@liveworkspace/workbench/components/canvas/menu-join';
import { buildingStripWidth, centredRect, roomForBuildingStrip } from './strip-hold-room';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { toSurfacePx } from '@liveworkspace/workbench/lib/ui-scale';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import {
  STRIP_CONTROL_GLYPH,
  STRIP_CONTROL_LABEL,
  STRIP_CONTROL_NAMED_SHORT,
  STRIP_RAIL_SCROLL,
  STRIP_TINT_BUTTON,
  STRIP_TINT_OPEN,
} from '@/components/chrome/toolbar-surface';
import { AVATAR_PALETTE_CATEGORIES, type AvatarPaletteCategoryId } from '@/lib/avatar-palette';
import { CategoryBarButtons, useCategoryBar, type BarCategory } from './CategoryBar';
import { CARD_CLASS, CardWidth, StripRow, stripRootLayout } from './ToolbarPalette';
import { Divider } from './strip-rail-items';
import { FlyoutHeader } from '@liveworkspace/workbench/components/palette/CategoryFlyout';
import { FLYOUT_FOOTER_CLASS } from '@liveworkspace/workbench/components/palette/category-flyout-items';
import {
  AVATAR_FLYOUT_WIDTH,
  AVATAR_FLYOUT_WIDTH_CLASS,
  PREVIEW_GAP_PX,
  PREVIEW_PX,
  previewFits,
  type AvatarPaletteActions,
} from './avatar-palette-widths';
import { loadToolPanels } from '@/lib/editor-deferred-code';

// The flyouts' bodies and the message popover load with the tool panels, on demand (fetched once the editor is
// idle, lib/editor-deferred-code.ts), so the strip itself costs the first load only its buttons.
const AvatarPaletteFlyout = dynamic(() => loadToolPanels().then((m) => m.AvatarPaletteFlyout), {
  ssr: false,
});
const AvatarMessagePopover = dynamic(() => loadToolPanels().then((m) => m.AvatarMessagePopover), {
  ssr: false,
});
const AvatarPalettePreview = dynamic(() => loadToolPanels().then((m) => m.AvatarPalettePreview), {
  ssr: false,
});

// The avatar palette (docs/specs/008-canvas/avatar-mode.md "The avatar palette"): while you walk, the palette strip
// dresses and moves your character instead of building the board. Same place, same parts as the building strip
// (ToolbarPalette): an Editor's Edit | Walk toggle first (its way back to building), then the look's categories on the
// left and the actions on the right, each a category-bar button opening its flyout (AvatarPaletteFlyouts), then Say
// where Search sits. A Participant and a Viewer never leave, so theirs has no toggle. The call's buttons are not the
// strip's: they sit in the Call dock, bottom centre (CallDock; owner 2026-11-07).

const SAY_SELECTOR = '[data-avatar-say], [data-avatar-say-button]';

// A T-shirt, for Clothes (lucide's shirt outline, which the icon set does not carry).
function ShirtIcon() {
  return (
    <Glyph size={18} units={24}>
      <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
    </Glyph>
  );
}

// A figure between two arrows pointing out, for Build: how broad, not how tall.
function BuildIcon() {
  return (
    <Glyph size={18} units={24}>
      <circle cx="12" cy="4.5" r="2.5" />
      <path d="M9 21v-5.5L8 9.5h8l-1 6V21" />
      <path d="M2.5 12h3.5M4 10.5 2.5 12 4 13.5M21.5 12H18M20 10.5l1.5 1.5-1.5 1.5" />
    </Glyph>
  );
}

const ICONS: Record<AvatarPaletteCategoryId, () => ReactNode> = {
  character: lucideGlyph(lucideUser, 18),
  clothes: ShirtIcon,
  hair: lucideGlyph(lucideScissors, 18),
  build: BuildIcon,
  // A drop of colour, for the skin's tone.
  skin: lucideGlyph(lucideDroplet, 18),
  status: lucideGlyph(lucideCircleDot, 18),
  behaviour: lucideGlyph(lucideHand, 18),
  reactions: lucideGlyph(lucidePartyPopper, 18),
};
const SayIcon = lucideGlyph(lucideMessageCircle, 18);

// The bar's categories, built once: the look (band 0) and the actions (band 1).
const CATEGORIES: readonly (BarCategory & { id: AvatarPaletteCategoryId })[] =
  AVATAR_PALETTE_CATEGORIES.map((c) => {
    const Icon = ICONS[c.id];
    return {
      id: c.id,
      label: c.label,
      description: c.description,
      group: c.group,
      icon: <Icon />,
      tiles: null,
      content: null,
      width: AVATAR_FLYOUT_WIDTH[c.id],
    };
  });
const LOOK = CATEGORIES.filter((c) => c.group === 0);
const ACTIONS = CATEGORIES.filter((c) => c.group === 1);

export type AvatarPaletteProps = AvatarPaletteActions & {
  // The chrome is away (an embed, the welcome flow): hidden rather than unmounted.
  hidden?: boolean;
  // The phone's row: the menu card beside the strip (ToolbarPalette's `leading`).
  leading?: ReactNode;
  // An Editor's Edit | Walk toggle (EditWalkToggle), first on the strip, Walk on: its way back to building. A
  // Participant and a Viewer always walk, so they get none (docs/specs/013-workspace/share-roles.md "Always walking").
  editWalk?: ReactNode;
  // Say something (absent for someone who may not speak, who gets no Say button). Answers whether it went.
  onSendMessage?: ((text: string) => boolean) | undefined;
  speechCooling?: boolean;
};

export function AvatarPalette(props: AvatarPaletteProps) {
  const { hidden, leading, onSendMessage } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const leadingRef = useRef<HTMLDivElement>(null);
  // The bar's hover intent, pinning and flyout popover, as the building strip's category bar has them.
  const bar = useCategoryBar(rootRef);
  const say = useStripPopover(rootRef, SAY_SELECTOR);
  const isMobile = useIsMobileViewport();
  const scale = useUiScale('toolbar');
  const swipe = leading !== undefined;
  // Named while the strip has room (useBarLabels); on a phone, where the look and the actions swipe, always (owner,
  // 2026-11-07: "it scrolls so its not an issue that they don't all fit on screen"), Say with them.
  const fittedLabels = useBarLabels(cardRef, {
    enabled: !isMobile,
    // The toggle comes and goes with an Editor's role preview, so it is part of the shape measured too.
    categoriesKey: `${CATEGORIES.map((c) => c.label).join('|')}#${props.editWalk ? 'toggle' : ''}`,
    scale,
  });
  // Too wide for the room between the menu box and the corner card even without its names (a tablet, a narrow
  // window), the strip ran under the corner card and hid React and Say. Then it stands in that gap and its look and
  // actions swipe as a phone's do, Say and the toggle staying put, until the gap could take the whole strip again.
  // Never on a phone, whose strip swipes beside the menu card already: a railed state left from a wider first measure
  // squeezed the phone's strip into the tablet's gap, its look and actions gone and Say spilling off its card.
  const [railedWide, setRailed] = useState(false);
  const railed = railedWide && !swipe;
  const crowding = useStripCrowding(cardRef, leading == null);
  const [railRight, setRailRight] = useState(0);
  // Left of centre by as much as the building strip, started at this strip's x, would run under the corner card
  // (strip-hold-room): screen px.
  const [roomShift, setRoomShift] = useState(0);
  // The strip's whole width, measured only while it stands whole: the strip that gave way fits the gap, so judging by
  // its own width would flip it back and forth.
  const wholeWidth = useRef(0);
  useLayoutEffect(() => {
    if (swipe || !cardRef.current || typeof ResizeObserver === 'undefined') return;
    // Read the card afresh each time: the strip's card is replaced as the bar settles.
    const measure = () => {
      const card = cardRef.current;
      if (!card?.isConnected) return;
      // With its names, as useBarLabels keeps it on the card: names arriving and going in one frame are heard by both, and
      // which hears first must not decide where the strip stands.
      if (!card.querySelector(':scope > [data-strip-rail]')) {
        const drawn = card.getBoundingClientRect().width;
        wholeWidth.current =
          drawn > 0 ? Math.max(drawn, Number(card.dataset.stripNaturalWidth) || 0) : 0;
      }
      // The box as it stands whole, as every strip goes by it: one that has dropped its wordmark for this strip must not
      // give the strip its room back.
      const box = document.querySelector<HTMLElement>('[data-toolbar-menu]');
      const menu = box ? menuNaturalRight(box) : 0;
      // The editor's box: the window, or its pane in a side by side split, which the corner card may not stand over.
      const view = editorViewportOf(card);
      const right = cornerCardClear(view.width, view.left);
      setRailRight(right);
      const leftBound = menu ? menu + STRIP_SIDE_SPACE_PX : view.left;
      // With no corner card over the editor, the strip still stands its 12px inset from the edge.
      const rightBound = view.left + view.width - Math.max(right, 12);
      setRailed(wholeWidth.current > rightBound - leftBound);
      // Not while the Edit | Walk switch holds the card off its place (strip-morph-dom holdPlace): measured from
      // there, the centre would be wrong.
      if (card.style.getPropertyValue('translate') || card.style.getPropertyValue('margin-left'))
        return;
      // A crowded strip stands at the right, not centred: it leaves no room (see `shift` below).
      if (crowding.crowded) {
        setRoomShift(0);
        return;
      }
      const centred = centredRect(card);
      // A hidden strip has no place to measure: it keeps the shift it has.
      if (centred.width <= 0) return;
      setRoomShift(
        roomForBuildingStrip({
          centredLeft: centred.left,
          leftBound,
          rightBound,
          buildWidth: buildingStripWidth(card),
        }),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(cardRef.current);
    const stopWatching = watchEditorViewport(measure);
    window.addEventListener(CORNER_CARD_EVENT, measure);
    return () => {
      observer.disconnect();
      stopWatching();
      window.removeEventListener(CORNER_CARD_EVENT, measure);
    };
    // Measured afresh as the strip stands centred again or not (the crowded strip stands at the right).
  }, [swipe, hidden, railed, crowding.crowded]);
  const rail = swipe || railed;
  const barLabels = fittedLabels || swipe;
  const crowded = crowding.crowded && !railed;
  const layout = stripRootLayout({
    scale,
    // Giving way in a gap too short for it, it ends at the gap's right (stripGapAlign).
    crowded: crowding.crowded,
    popoverOpen: bar.popover.open || say.open,
    hidden,
    between: railed
      ? { clear: crowding.clear, clearRight: Math.max(railRight, crowding.clearRight) }
      : undefined,
  });
  // Only a centred strip leaves the room: one at the right (crowded) or in the gap (railed) stands where it stands, and
  // a shift measured for the centre would carry it off the window's left.
  const shift = swipe || railed || crowded ? 0 : roomShift;
  const open = CATEGORIES.find((c) => c.id === bar.openId) ?? null;
  // The preview card: a desktop's, while a flyout is open, where the window has room right of it. Measured when the
  // flyout opens or moves and on a resize, never per frame.
  const [previewRoom, setPreviewRoom] = useState(false);
  const flyoutRight = bar.popover.right;
  const previewWanted = open !== null && !isMobile;
  useLayoutEffect(() => {
    if (!previewWanted) return;
    const measure = () => {
      const root = rootRef.current?.getBoundingClientRect();
      setPreviewRoom(!!root && previewFits(root.right, flyoutRight, window.innerWidth));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [previewWanted, flyoutRight]);
  // Escape closes the open flyout or Say, and nothing else: caught ahead of the editor's shortcuts, where Escape
  // would leave Avatar mode altogether. Typing elsewhere keeps its own Escape; Say's message field is caught here too,
  // since closing the popover under the key unmounted the field before its own Cancel ran and the editor then heard
  // the key and left the mode.
  const anyOpen = open !== null || say.open;
  const onEscape = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const inSay = e.target instanceof Element && e.target.closest('[data-avatar-say]') !== null;
    if (isTypingTarget(e.target) && !inSay) return;
    e.preventDefault();
    e.stopPropagation();
    if (open) bar.close(true);
    if (say.open) {
      say.setOpen(false);
      // Back to Say, as the strip's popovers hand focus back to their button.
      if (inSay)
        rootRef.current
          ?.querySelector<HTMLElement>('[data-avatar-say-button]')
          ?.focus({ preventScroll: true });
    }
  });
  useEffect(() => {
    if (!anyOpen) return;
    const onKey = (e: KeyboardEvent) => onEscape(e);
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [anyOpen]);

  const sayButton = onSendMessage ? (
    <HoverCard
      disabled={say.open}
      title="Say Something"
      description={
        isMobile
          ? 'Type a message that floats above your head.'
          : 'Type a message that floats above your head. Shortcut: Enter.'
      }
    >
      <button
        type="button"
        data-avatar-say-button=""
        data-tour-id="avatar-message"
        aria-label="Say something"
        aria-keyshortcuts={isMobile ? undefined : 'Enter'}
        aria-expanded={say.open}
        onClick={(e) =>
          say.open ? say.setOpen(false) : say.openFrom(e.currentTarget, 'right', 320)
        }
        // The tinted strip button the Call dock's buttons share (toolbar-surface).
        className={`${STRIP_TINT_BUTTON} ${barLabels ? STRIP_CONTROL_NAMED_SHORT : STRIP_CONTROL_GLYPH} ${
          say.open ? STRIP_TINT_OPEN : TOOLBAR_TRIGGER_TONE
        }`}
      >
        <span aria-hidden className="flex h-[18px] w-[18px] items-center justify-center">
          <SayIcon />
        </span>
        {barLabels ? <span className={STRIP_CONTROL_LABEL}>Say</span> : null}
      </button>
    </HoverCard>
  ) : null;

  const groups = (
    <>
      <div data-tour-id="avatar-character" className="flex">
        <CategoryBarButtons bar={bar} categories={LOOK} labels={barLabels} ariaLabel="Your Look" />
      </div>
      <Divider />
      <div data-tour-id="avatar-actions" className="flex">
        <CategoryBarButtons bar={bar} categories={ACTIONS} labels={barLabels} ariaLabel="Actions" />
      </div>
    </>
  );

  return (
    <div
      ref={rootRef}
      data-avatar-palette=""
      // Measured as the strip by what clears it (useStripCrowdsCorners, the mode banner), as the building strip is.
      data-toolbar-palette=""
      data-region="palette"
      data-panel-translucent=""
      {...layout}
      style={shift > 0 ? { ...layout.style, translate: `${-shift / scale}px` } : layout.style}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <StripRow leading={leading} leadingRef={leadingRef}>
        <CardWidth swipe={rail} least={railed ? toSurfacePx(crowding.least, scale) : undefined}>
          <div
            ref={cardRef}
            data-tour-id="palette"
            {...(swipe ? {} : { [STRIP_RAIL_GIVES]: '' })}
            data-floating-panel=""
            data-split-chrome=""
            className={`${
              rail ? `${CARD_CLASS} min-w-0 [&>:not([data-strip-rail])]:shrink-0` : CARD_CLASS
            }`}
          >
            {/* An Editor's Edit | Walk toggle, first, so it stays put as the building strip gives way to this one
                (docs/specs/008-canvas/avatar-mode.md "The Edit | Walk toggle"). */}
            {props.editWalk ?? null}
            {/* On a phone, or where the strip gave way, the look and the actions swipe together; Say stays put. */}
            {rail ? (
              <div data-strip-rail="" className={`flex min-w-0 items-center ${STRIP_RAIL_SCROLL}`}>
                {groups}
              </div>
            ) : (
              groups
            )}
            {sayButton ? (
              <>
                <Divider />
                {sayButton}
              </>
            ) : null}
          </div>
        </CardWidth>
      </StripRow>
      {open ? (
        <StripPopover
          right={bar.popover.right}
          isMobile={isMobile}
          scale={scale}
          name={open.label}
          dataAttr="data-category-flyout"
          widthClass={AVATAR_FLYOUT_WIDTH_CLASS[open.id]}
          glide
          bare
        >
          <div
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') bar.hoverFlyout();
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') bar.leave();
            }}
          >
            <AvatarPaletteFlyout
              key={open.id}
              category={open}
              icon={open.icon}
              actions={props}
              mobile={isMobile}
              focusFirst={bar.viaKeyboard}
            />
          </div>
        </StripPopover>
      ) : null}
      {open && previewWanted && previewRoom ? (
        // Its own card, 8 px right of the flyout and level with its top. A press on it is not outside the flyout
        // (`data-category-flyout-side`, the bar's own selector), and the pointer crossing onto it keeps a flyout opened
        // by hover open, as the flyout itself does.
        <StripPopover
          right={flyoutRight - PREVIEW_GAP_PX - PREVIEW_PX}
          isMobile={false}
          scale={scale}
          dataAttr="data-category-flyout-side"
          widthClass="w-[18rem]"
          glide
          bare
        >
          <div
            data-avatar-preview=""
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') bar.hoverFlyout();
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') bar.leave();
            }}
          >
            <AvatarPalettePreview config={props.config} shirt={props.shirt} status={props.status} />
          </div>
        </StripPopover>
      ) : null}
      {say.open && onSendMessage ? (
        <StripPopover
          right={say.right}
          isMobile={isMobile}
          scale={scale}
          dataAttr="data-avatar-say"
          name="Say Something"
          widthClass="w-[20rem]"
          bare
        >
          {/* Built like the flyouts beside it: their header, the body at their padding, the actions in their footer
              bar (docs/specs/008-canvas/avatar-mode.md "The message popover"). */}
          <AvatarMessagePopover
            header={
              <FlyoutHeader
                icon={<SayIcon />}
                title="Say Something"
                tagline="Words that float up above your head."
              />
            }
            bodyClassName="p-3"
            footerClassName={`${FLYOUT_FOOTER_CLASS} py-2.5`}
            coolingDown={!!props.speechCooling}
            onSend={(text) => {
              const sent = onSendMessage(text);
              // Closed, so the bubble is seen rising.
              if (sent) say.setOpen(false);
              return sent;
            }}
            onCancel={() => say.setOpen(false)}
          />
        </StripPopover>
      ) : null}
    </div>
  );
}
