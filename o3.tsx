import * as K from './kit';
const { I, cx, H, TXT, MUTED, Btn, BrandGlyph, siteOf } = K;
const PAPER = 'overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800';
/* 3D Invite Link: the other half of inviting, beside Invite by Email. */
export function Link3({ s = 'on', phone = false, bare = false }: { s?: K.LinkState; phone?: boolean; bare?: boolean }) {
  const on = s === 'on' || s === 'copied', id = `l3-${s}`;
  return (
    <section aria-labelledby={id} className={cx('flex min-w-0 flex-col gap-3', !bare && cx(PAPER, 'p-4'))}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h2 id={id} className={H}>Invite Link</h2><span className={cx('text-xs', MUTED)}>{on ? 'Ends 7 Jan 2027' : 'Off'}</span></div>
      {on ? <>
        <div className={cx('flex gap-2', phone && 'flex-col')}><input readOnly aria-label="Join link" value={K.LINK} className="h-11 min-w-0 flex-1 shrink-0 truncate rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-700 dark:border-slate-600 dark:bg-slate-900/60 dark:text-slate-200" style={{ flexShrink: 1, flexBasis: phone ? 44 : 0 }} />
          <Btn kind="primary" phone className={cx('min-w-[7.75rem]', s === 'copied' && '!bg-emerald-700')} icon={s === 'copied' ? <I.CheckIcon size={15} /> : <I.CopyIcon size={14} />}>{s === 'copied' ? 'Copied' : 'Copy Link'}</Btn></div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1"><span className="text-[13px] text-slate-600 dark:text-slate-300">Joins as a <b className="font-semibold text-slate-900 dark:text-white">Member</b></span><span className="ml-auto flex gap-4"><K.TextAction phone={phone}>Make a New Link</K.TextAction><K.TextAction phone={phone} tone="rose">Turn Off</K.TextAction></span></div>
      </> : <div className={cx('flex gap-3', phone ? 'flex-col' : 'items-center')}><p className={cx(TXT, 'min-w-0 flex-1')}>Turn it on to let anyone signed in join as a Member for 7 days.</p><Btn phone busy={s === 'busy'} icon={s === 'busy' ? <K.Spin /> : null} className="dark:!border-slate-600">Turn On Link</Btn></div>}
    </section>
  );
}
export function Add3({ size }: { size: K.Size }) {
  const two = size === 'd' || size === 'w';
  return <div className={cx(PAPER, 'grid p-5', two ? 'grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-6' : 'grid-cols-1 gap-5')}><K.Composer size={size} bare /><div className={cx('min-w-0 border-slate-200 dark:border-slate-700', two ? 'border-l pl-6' : 'border-t pt-5')}><Link3 bare phone={size === 'p'} /></div></div>;
}
/* 3A and 3B on Free: one wide band. */
export function Band3({ size, paused = false }: { size: K.Size; paused?: boolean }) {
  const p = size === 'p', row = size === 'd' || size === 'w';
  return (
    <K.Offer aria-labelledby="b3" className={p ? 'p-5' : 'p-6'}>
      <div className={cx('flex', row ? 'items-center gap-8' : 'flex-col gap-5')}>
        <div className="shrink-0"><K.Flow ground="dark" scale={row ? 1.3 : 1.15} state={paused ? 'stopped' : 'flow'} /></div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5"><h2 id="b3" className="m-0 text-[19px] font-semibold leading-6 tracking-tight">{paused ? 'Your Drive sync is paused' : 'Take this space further'}</h2><K.ProPill /></div>
          <ul className={cx('m-0 mt-3 list-none gap-x-8 gap-y-3 p-0', size === 'w' ? 'grid grid-cols-3' : 'grid grid-cols-1', row && size !== 'w' && '!grid-cols-2')}>
            <li><h3 className="m-0 flex items-center gap-1.5 text-[13.5px] font-semibold"><K.GoogleDriveLogo className="size-3.5" />Google Drive</h3><p className="m-0 text-pretty text-[12.5px] leading-[18px] text-white/90">{paused ? 'Files already in Google Drive stay. Syncing picks up where it left off.' : 'Copy the space’s files and folders into one Google Drive folder.'}</p></li>
            <li><h3 className="m-0 flex items-center gap-1.5 text-[13.5px] font-semibold"><I.UserPlusIcon size={14} />Room for Everyone</h3><p className="m-0 text-pretty text-[12.5px] leading-[18px] text-white/90">Free holds 5 people in a space. Pro has no limit.</p></li>
            {size === 'w' ? <li><h3 className="m-0 flex items-center gap-1.5 text-[13.5px] font-semibold"><I.SparkleIcon />Higher Limits in Every App</h3><p className="m-0 text-[12.5px] leading-[18px] text-white/90">6× the AI, and 5 GB of storage each.</p></li> : null}
          </ul>
        </div>
        <div className={cx('flex shrink-0 flex-col gap-2', row && 'w-[10.5rem]')}><K.WhiteButton h={p ? 'h-12' : 'h-10'} className="w-full">Upgrade to Pro</K.WhiteButton>{paused ? <K.GlassButton h={p ? 'h-11' : 'h-9'}>Disconnect</K.GlassButton> : <p className="m-0 text-center text-[12px] text-white/80">You’re on the Free Plan</p>}</div>
      </div>
    </K.Offer>
  );
}
/* 3A and 3B settled: two rows of one quiet list. */
export const Rows3 = ({ children }: any) => <div className={cx(PAPER, 'divide-y divide-slate-100 dark:divide-slate-700/70')}>{children}</div>;
export function Drive3({ s, size = 'd', solo = false }: { s: K.DriveState; size?: K.Size; solo?: boolean }) {
  const m = K.DRIVE[s], p = size === 'p', id = `d3-${s}`;
  if (s === 'pro' || s === 'pausedPlan') return <Band3 size={size} paused={s === 'pausedPlan'} />;
  const set = m.phase === 'setup' || s === 'renaming';
  const buttons = m.buttons.length ? <div className="flex shrink-0 gap-2">{m.buttons.map((b) => <Btn key={b.l} kind={b.k ?? 'secondary'} phone={p} busy={b.busy} disabled={b.off} icon={b.busy ? <K.Spin /> : null} className="!px-3 !text-[13px] dark:!border-slate-600">{b.l}</Btn>)}</div> : null;
  const row = (
    <section aria-labelledby={id} className={cx('flex flex-col gap-3', p ? 'p-4' : 'px-5 py-4')}>
      <div className={cx('flex gap-x-4 gap-y-3', p ? 'flex-col' : 'items-center')}>
        <div className="flex min-w-0 flex-1 items-center gap-3.5"><K.DriveTile size={40} />
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-3 gap-y-0.5"><h2 id={id} className={H}>Google Drive</h2><span className="[&>span]:!ml-0"><K.Status m={m} /></span></div>
            <p className={cx(TXT, 'mt-0.5')}>{m.by && s !== 'renaming' ? <>{m.by}, in <a href="#" className="font-semibold text-slate-900 underline underline-offset-2 dark:text-slate-100">Harbour Studio (liveworkspace)</a></> : m.note ?? m.text ?? m.by}</p>
            {m.problem ? <p role="status" className={cx(TXT, 'mt-1', m.warn && '!text-amber-900 dark:!text-amber-200')}>{m.problem}</p> : null}</div></div>
        {set ? null : buttons}
      </div>
      {set ? <div className={cx('flex gap-3', p ? 'flex-col' : 'items-end pl-[54px]')}><div className="min-w-0 flex-1"><K.FolderName id={`${id}-f`} phone={p} off={m.buttons[0]!.off || m.buttons[0]!.busy} hint={false} label={s === 'renaming' ? 'New folder name' : 'Folder name'} /></div>{buttons}</div> : null}
    </section>
  );
  return solo ? <Rows3>{row}</Rows3> : row;
}
export function Plan3({ s, size = 'd', solo = false }: { s: K.PlanState; size?: K.Size; solo?: boolean }) {
  const m = K.PLAN[s], p = size === 'p', id = `p3-${s}`;
  const row = (
    <section aria-labelledby={id} className={cx('flex flex-col gap-3', p ? 'p-4' : 'px-5 py-4')}>
      <div className={cx('flex gap-x-4 gap-y-3', p ? 'flex-col' : 'items-center')}>
        <div className="flex min-w-0 flex-1 items-center gap-3.5"><K.Tile size={40} tone={m.free ? 'quiet' : 'calm'}><I.SparkleIcon /></K.Tile><div className="min-w-0"><div className="flex flex-wrap items-center gap-x-2.5"><h2 id={id} className={H}>Plan</h2><span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">{m.free ? 'Free' : <><K.ProBadge form="solid" size="sm" tooltip={false} />{m.seats}</>}</span></div><p className={cx(TXT, 'mt-0.5')}>{m.line}</p></div></div>
        {m.button ? <Btn phone={p} className="!text-[13px] dark:!border-slate-600">{m.button}</Btn> : null}
      </div>
      {m.notice ? <K.Notice n={m.notice} phone={p} /> : null}
    </section>
  );
  return solo ? <Rows3>{row}</Rows3> : row;
}
/* 3C Roles: two people side by side, with who holds each. */
export function Roles3({ size, plan = 'free', guest = false }: { size: K.Size; plan?: K.Plan; guest?: boolean }) {
  const p = size === 'p', list = plan === 'pro' ? K.PEOPLE_PRO : K.PEOPLE_FREE;
  const side = (role: 'admin' | 'member') => {
    const a = role === 'admin', who = guest ? (a ? ['You'] : []) : list.filter((m) => m.r === role).map((m) => m.n), rows = a ? K.ADMINS : K.BOTH;
    return (
      <div className={cx('relative isolate flex min-w-0 flex-col gap-4', p ? 'p-4' : 'p-5', a ? 'bg-indigo-50/80 dark:bg-indigo-400/10' : 'bg-white dark:bg-slate-800')}>
        {a ? <K.GridLines /> : null}
        <div className="flex items-center gap-3"><K.Tile size={44} tone={a ? 'calm' : 'quiet'} className={a ? '!bg-indigo-600 !text-white !ring-indigo-600 dark:!bg-indigo-500' : ''}>{a ? <I.ShieldIcon /> : <I.UserIcon />}</K.Tile><div className="min-w-0 flex-1"><h3 className="m-0 text-[16px] font-semibold text-slate-900 dark:text-slate-50">{a ? 'Admin' : 'Member'}</h3><p className="m-0 text-[13px] text-slate-600 dark:text-slate-300">{a ? 'Everything a Member can, and runs the space' : 'Works on everything in the space'}</p></div>
          {who.length ? <span role="img" aria-label={guest ? 'You' : who.join(', ')} className="flex shrink-0">{who.slice(0, 3).map((n, i) => <K.Face key={n} n={n === 'You' ? 'Y O' : n} size={28} className={cx('ring-2', a ? 'ring-indigo-50 dark:ring-slate-800' : 'ring-white dark:ring-slate-800', i && '-ml-1.5')} />)}{who.length > 3 ? <span className="-ml-1.5 inline-flex size-7 items-center justify-center rounded-full bg-slate-200 text-[11px] font-semibold text-slate-700 ring-2 ring-white dark:bg-slate-600 dark:text-white dark:ring-slate-800">+{who.length - 3}</span> : null}</span> : null}</div>
        <ul className={cx('m-0 grid list-none gap-2 p-0', size === 'd' || size === 'w' ? 'grid-cols-3' : 'grid-cols-1')}>{rows.map((r) => <li key={r.t} className={cx('flex gap-2.5 rounded-xl text-[13px] font-medium leading-[18px] text-slate-800 ring-1 dark:text-slate-100', size === 'd' || size === 'w' ? 'flex-col p-3' : 'items-center px-3 py-2.5', a ? 'bg-white ring-indigo-100 dark:bg-slate-800 dark:ring-indigo-400/25' : 'bg-slate-50 ring-slate-200 dark:bg-slate-700/40 dark:ring-slate-600')}><span className={cx('[&_svg]:size-[18px]', a ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-600 dark:text-slate-300')}>{r.i}</span>{r.t}</li>)}</ul>
      </div>
    );
  };
  return (
    <section aria-labelledby="r3" className={PAPER}>
      <div className={cx('flex items-baseline justify-between gap-3 border-b border-slate-200 dark:border-slate-700', p ? 'px-4 py-3' : 'px-5 py-3.5')}><h2 id="r3" className={H}>What Each Role Can Do</h2><a href="#" className="whitespace-nowrap text-[13px] font-medium text-slate-700 underline underline-offset-2 dark:text-slate-200">{p ? 'Learn more' : 'Learn about team roles'}</a></div>
      <div className={cx('grid', size === 'd' || size === 'w' ? 'grid-cols-2' : 'grid-cols-1')}>{side('member')}{side('admin')}</div>
    </section>
  );
}
/* 3E Guest: the list they would have, with the ask in front of it. */
export function Guest3({ size }: { size: K.Size }) {
  const p = size === 'p', row = size === 'd' || size === 'w';
  const ghost = (icon: any, a: string, b: string, tag: string) => <li className="flex items-center gap-3 rounded-xl bg-slate-900/20 px-3 py-2.5 ring-1 ring-white/20">{icon}<span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-[13.5px] font-semibold leading-5">{a}</span><span className="text-[12px] leading-4 text-white/90">{b}</span></span><span className="rounded-full bg-slate-900/20 px-2 text-[11px] font-semibold leading-5 ring-1 ring-white/25">{tag}</span></li>;
  const blank = (i: any) => <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-white/60">{i}</span>;
  return (
    <K.Offer aria-labelledby="g3" className={p ? 'p-5' : 'p-7'}>
      <div className={cx('flex', row ? 'items-center gap-12' : 'flex-col gap-6')}>
        <div className="min-w-0 flex-1"><h2 id="g3" className={cx('m-0 font-semibold tracking-tight', p ? 'text-[21px] leading-7' : 'text-[24px] leading-8')}>It’s Just You in Here</h2><p className="m-0 mt-1.5 max-w-[32rem] text-pretty text-sm leading-[21px] text-white/85">Create a free account and add up to 5 people, by email or with a link. Everything you’ve made as a guest comes with you, and you’ll be back here to add them.</p>
          <div className={cx('mt-5 flex', p ? 'flex-col items-center gap-1' : 'items-center gap-4')}><K.WhiteButton h={p ? 'h-12' : 'h-10'} className={p ? 'w-full !text-[15px]' : '!px-5'}>Create Account</K.WhiteButton><a href="#" className={cx('text-[13px] font-semibold text-white underline underline-offset-4', p && 'inline-flex min-h-11 items-center')}>I already have one</a></div></div>
        <ul className={cx('m-0 flex list-none flex-col gap-2 p-0', row ? 'w-[24rem] shrink-0' : '')}>{ghost(<K.Face n="Y O" />, 'You', 'Everything you’ve made so far', 'Admin')}{ghost(blank(<I.MailIcon />), 'Invited by email', 'Opens and edits with you', 'Member')}{ghost(blank(<I.LinkIcon />), 'Joined with your link', 'Opens and edits with you', 'Member')}</ul>
      </div>
    </K.Offer>
  );
}
/* 3F Trash: the stay as a line, each item standing on the day it goes. */
export function TrashBox3({ size, offer, days, empty = false, pro = false }: any) {
  const p = size === 'p' || size === 't', items = empty ? [] : pro ? K.TRASH_PRO : K.TRASH_ITEMS, id = `t3-${offer}-${days}`, steps = days === 7 ? 7 : size === 'p' ? 6 : 10;
  const line = (
    <div className="min-w-0 flex-1" role="img" aria-label={empty ? `Nothing is waiting. Items stay ${days} days.` : items.map((i: any) => `${i.t} leaves in ${i.left} ${i.left === 1 ? 'day' : 'days'}`).join('. ')}>
      <div className="relative h-9">{items.map((it: any) => { const soon = it.left <= (days === 7 ? 2 : 7); return <span key={it.t} className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${(it.left / days) * 100}%` }}><span className={cx('flex size-7 items-center justify-center rounded-lg bg-white shadow-sm ring-1 dark:bg-slate-700', soon ? 'ring-2 ring-amber-500' : 'ring-slate-300 dark:ring-slate-500')}><span className="size-4" style={{ color: siteOf(it.app).accent }}><BrandGlyph className="size-full" /></span></span><span className={cx('h-2 w-0.5', soon ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-500')} /></span>; })}</div>
      <K.Ticks n={steps} lit={steps} h={8} gap={3} litClass="bg-slate-500 dark:bg-slate-400" />
      <div aria-hidden className="mt-1.5 flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300"><span>Today</span><span>{days} days</span></div>
    </div>
  );
  return (
    <section aria-labelledby={id} className={cx(PAPER, p ? 'p-4' : 'p-5')}>
      <h2 id={id} className="m-0 text-[17px] font-semibold text-slate-900 dark:text-slate-50">Kept for {days} Days</h2><p className={cx(TXT, 'mt-0.5')}>Then an item is removed for good. Restoring one puts it back where it was.</p>
      <div className={cx('mt-4 flex', p ? 'flex-col gap-3' : 'items-stretch gap-2')}>{line}
        {offer ? <K.Offer as="div" className={cx('flex items-center gap-4 !rounded-xl !shadow-none', p ? 'p-3.5' : 'self-end px-4 py-3')}><div className="min-w-0 flex-1"><p className="m-0 whitespace-nowrap text-[14px] font-semibold leading-5">30 Days With Pro</p><p className="m-0 text-pretty text-xs leading-[17px] text-white/80">{empty ? 'Three more weeks to decide' : 'For what’s in here now, too'}</p></div><K.WhiteButton h={p ? 'h-11' : 'h-9'}>{offer === 'ask' ? 'Ask an Admin' : 'See Pro'}</K.WhiteButton></K.Offer> : null}
      </div>
    </section>
  );
}
export function Empty3({ days }: any) {
  return <div className={cx('flex flex-col items-center rounded-2xl border-2 border-dashed border-slate-300 px-6 py-16 text-center dark:border-slate-700')}><K.Tile size={56} tone="quiet" className="!rounded-2xl [&_svg]:!size-6"><I.TrashIcon /></K.Tile><h2 className="m-0 mt-4 text-[17px] font-semibold text-slate-900 dark:text-slate-50">Nothing in the Trash</h2><p className={cx(TXT, 'mt-1 max-w-sm')}>Delete an item and it waits here for {days} days, so you can restore it.</p></div>;
}
