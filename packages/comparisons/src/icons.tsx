import type { ReactNode } from 'react';

// The comparison pages' glyphs: lucide's shapes on its 24-unit grid, drawn here so the package needs
// no app's icon package. Each is decorative and square, in the parent's text colour, with a stroke of
// about 1.5 on-screen px whatever its size.

export type Icon = (props: { size?: number; className?: string }) => ReactNode;

function lucide(children: ReactNode): Icon {
  return function LucideIcon({ size = 16, className }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        aria-hidden
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth={(24 / size) * 1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    );
  };
}

// The pages' own chrome.
export const CheckIcon = lucide(<path d="M20 6 9 17l-5-5" />);
export const DotIcon = lucide(
  <>
    <circle cx={12} cy={12} r={1} />
    <circle cx={12} cy={12} r={10} />
  </>,
);
export const ArrowRightIcon = lucide(
  <>
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </>,
);
export const ChevronDownIcon = lucide(<path d="m6 9 6 6 6-6" />);

// What each kind of competitor is (looks.ts), never its logo.
export const HighlighterIcon = lucide(
  <>
    <path d="m9 11-6 6v3h9l3-3" />
    <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
  </>,
);
export const StickyNoteIcon = lucide(
  <>
    <path d="M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z" />
    <path d="M15 3v5a1 1 0 0 0 1 1h5" />
  </>,
);
export const ListTreeIcon = lucide(
  <>
    <path d="M8 5h13" />
    <path d="M13 12h8" />
    <path d="M13 19h8" />
    <path d="M3 10a2 2 0 0 0 2 2h3" />
    <path d="M3 5v12a2 2 0 0 0 2 2h3" />
  </>,
);
export const PencilIcon = lucide(
  <>
    <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
    <path d="m15 5 4 4" />
  </>,
);
export const WorkflowIcon = lucide(
  <>
    <rect x={3} y={3} width={8} height={8} rx={2} />
    <path d="M7 11v4a2 2 0 0 0 2 2h4" />
    <rect x={13} y={13} width={8} height={8} rx={2} />
  </>,
);
export const ShapesIcon = lucide(
  <>
    <path d="M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z" />
    <rect x={3} y={14} width={7} height={7} rx={1} />
    <circle cx={17.5} cy={17.5} r={3.5} />
  </>,
);
export const NetworkIcon = lucide(
  <>
    <rect x={16} y={16} width={6} height={6} rx={1} />
    <rect x={2} y={16} width={6} height={6} rx={1} />
    <rect x={9} y={2} width={6} height={6} rx={1} />
    <path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" />
    <path d="M12 12V8" />
  </>,
);
export const SquareKanbanIcon = lucide(
  <>
    <rect x={3} y={3} width={18} height={18} rx={2} />
    <path d="M8 7v7" />
    <path d="M12 7v4" />
    <path d="M16 7v9" />
  </>,
);
export const ListChecksIcon = lucide(
  <>
    <path d="M13 5h8" />
    <path d="M13 12h8" />
    <path d="M13 19h8" />
    <path d="m3 17 2 2 4-4" />
    <path d="m3 7 2 2 4-4" />
  </>,
);
export const LayoutGridIcon = lucide(
  <>
    <rect x={3} y={3} width={7} height={7} rx={1} />
    <rect x={14} y={3} width={7} height={7} rx={1} />
    <rect x={14} y={14} width={7} height={7} rx={1} />
    <rect x={3} y={14} width={7} height={7} rx={1} />
  </>,
);
export const BookOpenIcon = lucide(
  <>
    <path d="M12 5v16" />
    <path d="M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z" />
  </>,
);
export const ListTodoIcon = lucide(
  <>
    <path d="M13 5h8" />
    <path d="M13 12h8" />
    <path d="M13 19h8" />
    <path d="m3 17 2 2 4-4" />
    <rect x={3} y={4} width={6} height={6} rx={1} />
  </>,
);
export const CircleCheckIcon = lucide(
  <>
    <circle cx={12} cy={12} r={10} />
    <path d="m16 9-5.5 5.5L8 12" />
  </>,
);
export const DatabaseIcon = lucide(
  <>
    <ellipse cx={12} cy={5} rx={9} ry={3} />
    <path d="M3 5V19A9 3 0 0 0 21 19V5" />
    <path d="M3 12A9 3 0 0 0 21 12" />
  </>,
);
export const TableIcon = lucide(
  <>
    <path d="M12 3v18" />
    <rect x={3} y={3} width={18} height={18} rx={2} />
    <path d="M3 9h18" />
    <path d="M3 15h18" />
  </>,
);
export const AppWindowIcon = lucide(
  <>
    <rect x={2} y={4} width={20} height={16} rx={2} />
    <path d="M10 4v4" />
    <path d="M2 8h20" />
    <path d="M6 4v4" />
  </>,
);
export const PenToolIcon = lucide(
  <>
    <path d="M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z" />
    <path d="m18 13-1.375-6.874a1 1 0 0 0-.746-.776L3.235 2.028a1 1 0 0 0-1.207 1.207L5.35 15.879a1 1 0 0 0 .776.746L13 18" />
    <path d="m2.3 2.3 7.286 7.286" />
    <circle cx={11} cy={11} r={2} />
  </>,
);
export const MapIcon = lucide(
  <>
    <path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z" />
    <path d="M15 5.764v15" />
    <path d="M9 3.236v15" />
  </>,
);
export const ArmchairIcon = lucide(
  <>
    <path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3" />
    <path d="M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z" />
    <path d="M5 18v2" />
    <path d="M19 18v2" />
  </>,
);

// liveknowledge's competitors, team knowledge tools: shelves of books, a notebook, a checked document, a shield
// with a tick, a branch and a folder.
export const LibraryIcon = lucide(
  <>
    <path d="m16 6 4 14" />
    <path d="M12 6v14" />
    <path d="M8 8v12" />
    <path d="M4 4v16" />
  </>,
);
export const NotebookTextIcon = lucide(
  <>
    <path d="M2 6h4M2 10h4M2 14h4M2 18h4" />
    <rect x={4} y={2} width={16} height={20} rx={2} />
    <path d="M9.5 8h5M9.5 12H16M9.5 16H14" />
  </>,
);
export const FileCheckIcon = lucide(
  <>
    <path d="M15 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V7z" />
    <path d="M14 2v4a2 2 0 002 2h4" />
    <path d="m9 15 2 2 4-4" />
  </>,
);
export const ShieldCheckIcon = lucide(
  <>
    <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 01-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 011-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 011.52 0C14.51 3.81 17 5 19 5a1 1 0 011 1z" />
    <path d="m9 12 2 2 4-4" />
  </>,
);
export const GitBranchIcon = lucide(
  <>
    <path d="M6 3v12" />
    <circle cx={18} cy={6} r={3} />
    <circle cx={6} cy={18} r={3} />
    <path d="M18 9a9 9 0 01-9 9" />
  </>,
);
export const FolderIcon = lucide(
  <path d="M20 20a2 2 0 002-2V8a2 2 0 00-2-2h-7.9a2 2 0 01-1.69-.9L9.6 3.9A2 2 0 007.93 3H4a2 2 0 00-2 2v13a2 2 0 002 2z" />,
);

// livesites's site builders: building blocks (a visual builder with a CMS), layers (a design-led builder), a page
// template (an all-in-one builder that starts from a template) and a shop front (an all-in-one builder with commerce).
export const BlocksIcon = lucide(
  <>
    <rect width={7} height={7} x={14} y={3} rx={1} />
    <path d="M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3" />
  </>,
);
export const LayersIcon = lucide(
  <>
    <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
    <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
    <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
  </>,
);
export const LayoutTemplateIcon = lucide(
  <>
    <rect width={18} height={7} x={3} y={3} rx={1} />
    <rect width={9} height={7} x={3} y={14} rx={1} />
    <rect width={5} height={7} x={16} y={14} rx={1} />
  </>,
);
export const StoreIcon = lucide(
  <>
    <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
    <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
    <path d="M2 7h20" />
    <path d="M22 7v3a2 2 0 0 1-2 2 2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7" />
  </>,
);

// livepeople's: a sheet of rows (a spreadsheet), a written page (a running document), a calendar with its meeting kept
// (a meeting tool), a target (a people platform's goals) and a ticked clipboard (a check-in).
export const FileSpreadsheetIcon = lucide(
  <>
    <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
    <path d="M14 2v5a1 1 0 0 0 1 1h5" />
    <path d="M8 13h2M14 13h2M8 17h2M14 17h2" />
  </>,
);
export const FileTextIcon = lucide(
  <>
    <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
    <path d="M14 2v5a1 1 0 0 0 1 1h5" />
    <path d="M10 9H8M16 13H8M16 17H8" />
  </>,
);
export const CalendarCheckIcon = lucide(
  <>
    <path d="M8 2v3M16 2v3" />
    <rect width={18} height={18} x={3} y={3} rx={2} />
    <path d="M3 9h18" />
    <path d="m9 15 2 2 4-4" />
  </>,
);
export const TargetIcon = lucide(
  <>
    <circle cx={12} cy={12} r={10} />
    <circle cx={12} cy={12} r={6} />
    <circle cx={12} cy={12} r={2} />
  </>,
);
export const ClipboardCheckIcon = lucide(
  <>
    <rect width={8} height={4} x={8} y={2} rx={1} />
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    <path d="m9 14 2 2 4-4" />
  </>,
);
