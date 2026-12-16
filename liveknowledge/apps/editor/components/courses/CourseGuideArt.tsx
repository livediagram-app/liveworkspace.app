// The pictures of How Courses Work and the empty Courses view (Option 1 of "Courses Overview: Design Options"),
// drawn in the hero-art language with the guide's own colours (--cg-*: set by GUIDE_VARS on whatever holds them).

export const GUIDE_VARS =
  '[--cg-card:#fff] [--cg-sub:#f1f5f9] [--cg-bd2:#cbd5e1] [--cg-ink2:#334155] [--cg-br:#4d7c0f] [--cg-brBd:#a3d65a] [--cg-brInk:#3f6212] dark:[--cg-card:#0f172a] dark:[--cg-sub:#1e293b] dark:[--cg-bd2:#3b4a60] dark:[--cg-ink2:#cbd5e1] dark:[--cg-br:#516b29] dark:[--cg-brBd:rgba(137,192,53,.5)] dark:[--cg-brInk:#b8d985]';

export const PagesArt = () => (
  <svg width={72} height={56} viewBox="0 0 72 56" fill="none" aria-hidden>
    <rect
      x="10"
      y="10"
      width="30"
      height="38"
      rx="5"
      fill="var(--cg-sub)"
      stroke="var(--cg-bd2)"
      transform="rotate(-8 25 29)"
    />
    <rect x="24" y="6" width="32" height="42" rx="6" fill="var(--cg-card)" stroke="var(--cg-bd2)" />
    <rect x="30" y="13" width="16" height="4" rx="2" fill="var(--cg-ink2)" opacity={0.5} />
    <rect x="30" y="21" width="20" height="3" rx="1.5" fill="var(--cg-bd2)" />
    <rect x="30" y="27" width="15" height="3" rx="1.5" fill="var(--cg-bd2)" />
    <circle cx="52" cy="44" r="8" fill="var(--cg-br)" />
    <path
      d="m48.5 44 2.4 2.4 4.6-4.6"
      stroke="#fff"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const QuestionsArt = () => (
  <svg width={72} height={56} viewBox="0 0 72 56" fill="none" aria-hidden>
    <rect x="8" y="8" width="52" height="40" rx="7" fill="var(--cg-card)" stroke="var(--cg-bd2)" />
    <rect x="15" y="15" width="28" height="4" rx="2" fill="var(--cg-ink2)" opacity={0.5} />
    <circle cx="18" cy="28" r="3.5" fill="var(--cg-br)" />
    <rect x="25" y="26" width="24" height="4" rx="2" fill="var(--cg-brBd)" />
    <circle cx="18" cy="38" r="3.2" stroke="var(--cg-bd2)" strokeWidth="1.4" />
    <rect x="25" y="36" width="18" height="4" rx="2" fill="var(--cg-bd2)" />
    <path d="M62 8l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill="var(--cg-brInk)" />
  </svg>
);

export const LearnersArt = () => (
  <svg width={72} height={56} viewBox="0 0 72 56" fill="none" aria-hidden>
    <path
      d="M8 46c10-2 28-6 42-16"
      stroke="var(--cg-bd2)"
      strokeWidth="1.3"
      strokeDasharray="3 3"
      strokeLinecap="round"
    />
    <circle cx="14" cy="40" r="8" fill="var(--cg-card)" stroke="var(--cg-bd2)" />
    <circle cx="14" cy="38" r="2.6" stroke="var(--cg-ink2)" strokeWidth="1.3" />
    <path d="M10 44c1.4-2.6 6.6-2.6 8 0" stroke="var(--cg-ink2)" strokeWidth="1.3" />
    <circle cx="32" cy="32" r="8" fill="var(--cg-card)" stroke="var(--cg-bd2)" />
    <circle cx="32" cy="30" r="2.6" stroke="var(--cg-ink2)" strokeWidth="1.3" />
    <path d="M28 36c1.4-2.6 6.6-2.6 8 0" stroke="var(--cg-ink2)" strokeWidth="1.3" />
    <rect
      x="46"
      y="10"
      width="20"
      height="20"
      rx="5"
      fill="var(--cg-card)"
      stroke="var(--cg-bd2)"
    />
    <path d="M46 21h5l2 3h6l2-3h5" stroke="var(--cg-bd2)" strokeWidth="1.3" />
    <circle cx="64" cy="11" r="4.5" fill="var(--cg-br)" />
  </svg>
);

export const ResultsArt = () => (
  <svg width={72} height={56} viewBox="0 0 72 56" fill="none" aria-hidden>
    <rect
      x="10"
      y="30"
      width="10"
      height="18"
      rx="3"
      fill="var(--cg-card)"
      stroke="var(--cg-bd2)"
    />
    <rect
      x="24"
      y="22"
      width="10"
      height="26"
      rx="3"
      fill="var(--cg-card)"
      stroke="var(--cg-bd2)"
    />
    <rect
      x="38"
      y="26"
      width="10"
      height="22"
      rx="3"
      fill="var(--cg-card)"
      stroke="var(--cg-bd2)"
    />
    <rect x="52" y="12" width="10" height="36" rx="3" fill="var(--cg-br)" />
    <path d="M6 24h60" stroke="var(--cg-brBd)" strokeWidth="1.3" strokeDasharray="3 3" />
    <circle cx="57" cy="6" r="5" fill="var(--cg-card)" stroke="var(--cg-br)" strokeWidth="1.4" />
    <path
      d="m54.8 6 1.5 1.5 2.9-2.9"
      stroke="var(--cg-brInk)"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const ReadArt = () => (
  <svg width={72} height={56} viewBox="0 0 72 56" fill="none" aria-hidden>
    <path
      d="M36 16v32M10 14h16a10 10 0 0 1 10 10 10 10 0 0 1 10-10h16v30H46a10 6 0 0 0-10 4 10 6 0 0 0-10-4H10z"
      fill="var(--cg-card)"
      stroke="var(--cg-bd2)"
      strokeLinejoin="round"
    />
    <rect x="15" y="21" width="14" height="3" rx="1.5" fill="var(--cg-bd2)" />
    <rect x="15" y="28" width="11" height="3" rx="1.5" fill="var(--cg-bd2)" />
    <rect x="42" y="21" width="14" height="3" rx="1.5" fill="var(--cg-bd2)" />
    <rect x="42" y="28" width="12" height="3" rx="1.5" fill="var(--cg-brBd)" />
  </svg>
);

export const PassArt = () => (
  <svg width={72} height={56} viewBox="0 0 72 56" fill="none" aria-hidden>
    <circle cx="36" cy="26" r="17" fill="var(--cg-card)" stroke="var(--cg-bd2)" />
    <circle
      cx="36"
      cy="26"
      r="17"
      stroke="var(--cg-br)"
      strokeWidth="3"
      strokeDasharray="80 107"
      transform="rotate(-90 36 26)"
      strokeLinecap="round"
    />
    <path
      d="m29.5 26 4.5 4.5 8.5-8.5"
      stroke="var(--cg-brInk)"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M60 10l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z"
      fill="var(--cg-brInk)"
    />
    <path
      d="M12 40l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z"
      fill="var(--cg-brInk)"
      opacity={0.7}
    />
  </svg>
);

export const JourneyArt = () => (
  <svg width={300} height={132} viewBox="0 0 300 132" fill="none" aria-hidden>
    <path
      d="M44 92C80 120 100 40 140 56s52 58 88 30 40-44 52-40"
      stroke="var(--cg-brBd)"
      strokeWidth="1.5"
      strokeDasharray="4 4"
      strokeLinecap="round"
    />
    <g transform="translate(10 52)">
      <rect
        x="0"
        y="6"
        width="40"
        height="52"
        rx="7"
        fill="var(--cg-sub)"
        stroke="var(--cg-bd2)"
        transform="rotate(-8 20 32)"
      />
      <rect
        x="12"
        y="0"
        width="42"
        height="56"
        rx="8"
        fill="var(--cg-card)"
        stroke="var(--cg-bd2)"
      />
      <rect x="20" y="10" width="22" height="5" rx="2.5" fill="var(--cg-ink2)" opacity={0.5} />
      <rect x="20" y="21" width="26" height="4" rx="2" fill="var(--cg-bd2)" />
      <rect x="20" y="29" width="20" height="4" rx="2" fill="var(--cg-bd2)" />
      <rect x="20" y="37" width="24" height="4" rx="2" fill="var(--cg-bd2)" />
    </g>
    <g transform="translate(104 20)">
      <rect width="66" height="50" rx="9" fill="var(--cg-card)" stroke="var(--cg-bd2)" />
      <rect x="9" y="9" width="36" height="5" rx="2.5" fill="var(--cg-ink2)" opacity={0.5} />
      <circle cx="13" cy="25" r="4" fill="var(--cg-br)" />
      <rect x="22" y="23" width="32" height="4" rx="2" fill="var(--cg-brBd)" />
      <circle cx="13" cy="38" r="3.6" stroke="var(--cg-bd2)" strokeWidth="1.4" />
      <rect x="22" y="36" width="24" height="4" rx="2" fill="var(--cg-bd2)" />
    </g>
    <g transform="translate(176 76)">
      <circle cx="14" cy="20" r="13" fill="var(--cg-card)" stroke="var(--cg-bd2)" />
      <circle cx="14" cy="17" r="4" stroke="var(--cg-ink2)" strokeWidth="1.4" />
      <path d="M8 26c2-3.6 10-3.6 12 0" stroke="var(--cg-ink2)" strokeWidth="1.4" />
      <circle cx="40" cy="14" r="13" fill="var(--cg-card)" stroke="var(--cg-bd2)" />
      <circle cx="40" cy="11" r="4" stroke="var(--cg-ink2)" strokeWidth="1.4" />
      <path d="M34 20c2-3.6 10-3.6 12 0" stroke="var(--cg-ink2)" strokeWidth="1.4" />
    </g>
    <g transform="translate(238 10)">
      <rect
        x="0"
        y="34"
        width="11"
        height="22"
        rx="3"
        fill="var(--cg-card)"
        stroke="var(--cg-bd2)"
      />
      <rect
        x="15"
        y="24"
        width="11"
        height="32"
        rx="3"
        fill="var(--cg-card)"
        stroke="var(--cg-bd2)"
      />
      <rect x="30" y="12" width="11" height="44" rx="3" fill="var(--cg-br)" />
      <circle cx="48" cy="8" r="7" fill="var(--cg-card)" stroke="var(--cg-br)" strokeWidth="1.5" />
      <path
        d="m45 8 2 2 4-4"
        stroke="var(--cg-brInk)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
    <path
      d="M92 18l1.8 4.4 4.4 1.8-4.4 1.8-1.8 4.4-1.8-4.4-4.4-1.8 4.4-1.8z"
      fill="var(--cg-brInk)"
    />
    <path
      d="M226 118l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"
      fill="var(--cg-brInk)"
      opacity={0.7}
    />
  </svg>
);
