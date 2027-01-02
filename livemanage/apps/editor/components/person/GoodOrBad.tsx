import { tintClass } from './bits';
import * as Icon from './icons';

export function GoodOrBad({
  good,
  onChange,
}: {
  good: boolean;
  onChange: (good: boolean) => void;
}) {
  return (
    <div role="group" aria-label="Good or bad" className="flex gap-1.5">
      {[true, false].map((is) => (
        <button
          key={String(is)}
          type="button"
          aria-pressed={good === is}
          onClick={() => onChange(is)}
          className={`flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-own-ink ${good === is ? `${tintClass(is ? 'good' : 'bad')} shadow-[inset_0_0_0_2px_currentColor]` : 'bg-card text-body shadow-[inset_0_0_0_1px_var(--edge)] hover:bg-inner'}`}
        >
          {is ? <Icon.Award size={16} /> : <Icon.Flag size={16} />}
          {is ? 'Good' : 'Bad'}
        </button>
      ))}
    </div>
  );
}
