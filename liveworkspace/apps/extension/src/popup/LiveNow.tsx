// Live Now (extension.md "Toolbar popup"): the calls on in the person's spaces, each with Join, which opens the call
// in a small window beside their tabs.
import type { Appearance, LiveCall } from '../shared/types';
import { AppIcon } from '../ui/AppIcon';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { PhoneIcon } from '../ui/icons';
import { rpc } from '../ui/rpc';

export function LiveNow({ calls }: { calls: LiveCall[]; appearance: Appearance }) {
  if (!calls.length) return null;
  return (
    <section
      aria-label="Live now"
      className="rounded-xl border border-emerald-200 bg-linear-to-b from-emerald-50 to-white p-3 dark:border-emerald-900 dark:from-emerald-950/50 dark:to-slate-900"
    >
      <h2 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-emerald-800 uppercase dark:text-emerald-300">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-emerald-600" />
        </span>
        Live Now
      </h2>
      <ul className="flex flex-col gap-2.5">
        {calls.slice(0, 3).map((call) => (
          <li key={call.itemId} className="flex items-center gap-2.5">
            <AppIcon app={call.app} size={28} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold">{call.title}</div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="flex -space-x-1.5">
                  {call.names.slice(0, 3).map((name) => (
                    <Avatar key={name} name={name} size={18} ring="#ecfdf5" />
                  ))}
                </span>
                <span className="truncate text-[11px] text-emerald-800 dark:text-emerald-300">
                  {call.people} in the call
                </span>
              </div>
            </div>
            <Button
              tone="live"
              size="sm"
              icon={<PhoneIcon size={14} />}
              onClick={() =>
                void (async () => {
                  await rpc.joinCall({ link: call.link });
                  window.close();
                })()
              }
            >
              Join
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
