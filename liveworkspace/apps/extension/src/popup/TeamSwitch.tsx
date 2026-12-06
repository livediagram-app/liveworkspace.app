// The team the popup shows and makes new items in, beside the wordmark; hidden for someone in no team.
import { ChevronDownIcon } from '../ui/icons';

type Props = {
  team: string | null;
  teams: { id: string; name: string }[];
  onTeam: (team: string | null) => void;
};

export function TeamSwitch({ team, teams, onTeam }: Props) {
  if (!teams.length) return null;
  return (
    <label className="relative ml-1 inline-flex items-center">
      <span className="sr-only">Team</span>
      <select
        value={team ?? ''}
        onChange={(e) => onTeam(e.target.value || null)}
        className="h-7 cursor-pointer appearance-none rounded-md border border-slate-200 bg-white py-0 pr-7 pl-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
      >
        <option value="">All teams</option>
        {teams.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2 text-slate-500">
        <ChevronDownIcon size={12} />
      </span>
    </label>
  );
}
