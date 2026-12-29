// Each page's title bar, laid out for the room it has on screen (CanvasPages): which buttons it shows, whether they
// are named, and what is left for the label and the empty page's layout invite.
import { offersPageKindChoice, type LaidOutPage } from '@livesites/design';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import type { QuickStylePhoneRows } from '@/lib/quick-style-bar-slots';
import { appearanceNamed, titleBarFixedRoom, titleBarNamed } from './page-title-bar-room';

export function pageChromeLayout(
  page: LaidOutPage,
  {
    view,
    zoom,
    bare,
    mobile,
    quickStylePhone,
  }: {
    view: PagesModeView;
    zoom: number;
    bare: boolean;
    mobile: boolean;
    quickStylePhone: QuickStylePhoneRows | null;
  },
) {
  const { pages } = view;
  const edit = bare ? undefined : view.edit;
  // The label fits the page's on-screen width, less the title bar's buttons; too narrow, it
  // hides. The title bar's room on screen: the page's width at this zoom. The cog takes its
  // corner.
  const room = page.rect.width * zoom;
  // A locked page offers nothing to add (docs/specs/007-editor/pages-mode.md
  // "Locking a page"): no Layouts, no kind choice.
  const locked = page.locked === true;
  // A wireframe page's Layouts and Background sit beside its cog, always; a locked page offers
  // neither.
  const pageButtons = !!edit && !locked && page.kind === 'wireframe';
  // A wireframe page's Device, first beside its Layouts (PageDeviceButton).
  const deviceButton = pageButtons && page.kind === 'wireframe';
  // The first page, unchosen and empty, offers its kind first (FirstPageChoice).
  const choosing =
    !!edit && !bare && !locked && offersPageKindChoice(pages, page.id, edit.contentCount(page.id));
  // The title bar's fixed buttons (the cog, the lock and a wireframe page's): the label has what they leave.
  const buttons = {
    edit: !!edit,
    locked,
    page: pageButtons,
    device: deviceButton,
    // Quick Style's rows for this page's Appearance: only where Quick Style is in Appearance (a phone, an upright
    // tablet), the bar registering them there alone.
    selected: quickStylePhone?.pageId === page.id && quickStylePhone.rows.length > 0,
  };
  // The buttons name themselves on a desktop while the page is wide enough on screen to hold
  // them named; zoomed out further they drop to their icons, as a phone shows them. (The Quick Style bar no longer
  // sits beside it: on a desktop it is a sidebar down the canvas's left, docs/specs/008-canvas/quick-style-panel.md.)
  const labelled = titleBarNamed(room, buttons, mobile);
  // A phone's Appearance is named while the page on screen holds it (appearanceNamed).
  const appearanceLabelled = mobile && appearanceNamed(room, buttons);
  const fixedRoom = titleBarFixedRoom(buttons, mobile ? appearanceLabelled : labelled, mobile);
  // A wireframe page's sheet is its device (WireframeDeviceSheet): the paint is its screen's.
  const device = page.kind === 'wireframe';
  const labelRoom = room - fixedRoom;
  return {
    locked,
    pageButtons,
    deviceButton,
    choosing,
    buttons,
    labelled,
    appearanceLabelled,
    device,
    labelRoom,
  };
}
