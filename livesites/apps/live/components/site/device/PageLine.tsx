// The line over the frame (docs/specs/004-interface-design/device-preview.md "The frame"): the page and the device,
// no size ("Home · iPhone SE"). Over a held body it has a small ground of its own, as the page passes behind it.
export function PageLine({
  pageId,
  title,
  device,
  ground = false,
}: {
  pageId: string;
  title: string;
  device: string;
  ground?: boolean;
}) {
  return (
    <div
      data-site-page-label={pageId}
      className={`flex w-max gap-2 whitespace-nowrap text-slate-500 dark:text-slate-400 ${
        ground
          ? 'h-7 items-center rounded-full bg-white px-3 shadow-[0_1px_2px_rgb(15_23_42/0.08)] ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-white/10'
          : 'items-baseline'
      }`}
    >
      <span
        className={`text-[13px] font-semibold text-slate-800 dark:text-slate-100 ${ground ? 'text-optical-centre' : ''}`}
      >
        {title}
      </span>
      <span aria-hidden className={ground ? 'text-optical-centre' : undefined}>
        ·
      </span>
      <span
        data-site-frame-label=""
        data-site-frame-device=""
        className={`text-xs font-medium ${ground ? 'text-optical-centre' : ''}`}
      >
        {device}
      </span>
    </div>
  );
}
