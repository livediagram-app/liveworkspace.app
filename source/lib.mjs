import fs from 'fs';
const ICONS=(process.env.REPO??'.')+'/packages/icons/src/lucide/';
export const icon=(n,c='size-4',sw=2)=>{const src=fs.readFileSync(ICONS+n+'.ts','utf8');const p=JSON.parse(src.match(/= (\[.*\]);/s)[1]);
 return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 ${c}">${p.map(({t,w,h,...a})=>`<${t} ${Object.entries({...a,...(w!=null?{width:w,height:h}:{})}).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`).join('')}</svg>`};
const nowHtml=fs.readFileSync('shell/now-free-1440-light.html','utf8');
const LOGO={};for(const a of ['livediagram','liveplanner','livedocuments','livedesign','livehuddle','liveknowledge','livesites','livemanage']){const m=nowHtml.match(new RegExp(`data-row-app="${a}"[^>]*>(<svg.*?</svg>)`,'s'));LOGO[a]=m[1]}
let uid=0;export const logo=(a,c='size-4')=>{const k=`m${++uid}_`;return LOGO[a].replace(/ldm_r_[a-z0-9]+_/g,k).replace(/class="isolate overflow-visible [^"]*"/,`class="isolate overflow-visible shrink-0 ${c}"`)};
export const proBadge=(solid)=>{const m=nowHtml.match(/<span[^>]*data-pro-badge="outline".*?PRO<\/span><\/span>/s)[0];const o='border border-slate-300 bg-white text-slate-700 dark:border-slate-500 dark:bg-transparent dark:text-slate-200';return solid?m.replace(o,'bg-slate-900 text-white dark:bg-white dark:text-slate-900'):m};
export const N=x=>x.toLocaleString('en-GB');
export const bytes=b=>b>=1e9?N(Math.round(b/1e8)/10)+' GB':N(Math.round(b/1e6))+' MB';
const GB=1e9,MB=1e6;
// key, group, label, plain words, one app or null, monthly, format, free limit, pro limit per member (or flat), pooled
export const ROWS=[
 ['members','People','Members in a Space','Everyone who has joined the space',null,0,N,5,null],
 ['runs','Automation','Automation Runs','Each time a rule does something',null,1,N,250,2000,1],
 ['email','Automation','Email to Board','Emails that become cards','liveplanner',1,N,100,null],
 ['forms','Publishing','Form Responses','Answers to your forms','liveplanner',1,N,100,500,1],
 ['roadmaps','Publishing','Public Roadmaps','Boards published as a public page','liveplanner',0,N,0,null],
 ['kbs','Publishing','Public Knowledgebases','Knowledgebases published as a site','liveknowledge',0,N,0,null],
 ['ai','AI','AI Credits','What built-in AI spends',null,1,N,50,300,1],
 ['files','Storage and History','File Storage','Uploaded files, and pictures in every app',null,0,bytes,500*MB,5*GB,1],
 ['walk','Recording and Calls','Walkthroughs Stored','Recordings kept at once',null,0,N,5,250],
 ['calls','Recording and Calls','Call Minutes','A minute for each person in a call','livehuddle',1,N,1000,2000,1],
].map(([key,group,label,words,app,monthly,fmt,free,pro,pooled])=>({key,group,label,words,app,monthly,fmt,free,pro,pooled}));
export const KEPT=[
 ['People','Reviews for a Person','livemanage','Up to 2','Unlimited'],
 ['People','Your Own Rating Scale','livemanage','Not included','Included'],
 ['Publishing','Subscribe to Calendar','liveplanner','Not included','Included'],
 ['Publishing','Custom Domains','livesites','Not included','Included'],
 ['Publishing','Reader Insights','livedocuments','Last 7 days','180 days'],
 ['AI','Bring Your Own AI',null,'Free','Free'],
 ['AI','AI Knowledge History','liveknowledge','30 days','1 year'],
 ['Storage and History','Version History and Snapshots',null,'7 days','Unlimited'],
 ['Storage and History','Trash',null,'7 days','30 days'],
 ['Storage and History','Largest File',null,'50 MB','50 MB'],
 ['Storage and History','Google Drive Sync',null,'Not included','Included'],
 ['Storage and History','Diagrams Kept in GitHub','livediagram','Not included','Included'],
 ['Recording and Calls','Walkthrough Length',null,'5 minutes','30 minutes'],
];
export const GROUPS=['People','Automation','Publishing','AI','Storage and History','Recording and Calls'];
export const SPACE={
 free:{tier:'free',n:3,used:{members:3,runs:168,email:31,forms:100,roadmaps:0,kbs:0,ai:44,files:318*MB,walk:2,calls:380}},
 pro:{tier:'pro',n:8,used:{members:8,runs:6240,email:486,forms:1310,roadmaps:3,kbs:1,ai:2236,files:21.4*GB,walk:34,calls:5120}},
};
export const BY={free:{runs:[['liveplanner',109],['livediagram',41],['liveknowledge',18]],ai:[['liveknowledge',27],['livedocuments',12],['liveplanner',5]],files:[['Uploaded files',196*MB],['livedocuments',74*MB],['livediagram',48*MB]],walk:[['livediagram',2]]},
 pro:{runs:[['liveplanner',4368],['livediagram',1123],['liveknowledge',749]],ai:[['liveknowledge',1342],['livedocuments',537],['liveplanner',357]],files:[['Uploaded files',14.1*GB],['livedocuments',4.6*GB],['livediagram',2.7*GB]],walk:[['livediagram',21],['livedocuments',13]]}};
export const limitOf=(r,s)=>s.tier==='free'?r.free:r.pro===null?null:r.pooled?r.pro*s.n:r.pro;
export const proOf=(r,s)=>r.pro===null?'Unlimited':r.fmt(r.pooled?r.pro*s.n:r.pro);
export const stateOf=(r,s)=>{const l=limitOf(r,s),u=s.used[r.key];if(l===null)return'open';if(l===0)return'none';if(u>l)return'over';if(u>=l)return'full';return u/l>=.8?'near':'ok'};
export const words=(r,s)=>{const l=limitOf(r,s),u=s.used[r.key];return l===null?r.fmt(u):l===0?'Not included':`${r.fmt(u)} of ${r.fmt(l)}`};
export const BTN={primary:'inline-flex h-9 max-sm:h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-4 text-[13px] font-semibold text-white shadow-sm hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-700 whitespace-nowrap',
 secondary:'inline-flex h-9 max-sm:h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-800 shadow-sm hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 whitespace-nowrap'};
export const PAPER='overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800';
export const MUTE='text-slate-500 dark:text-slate-400';
export const INK='text-slate-900 dark:text-slate-100';
// A state is always an icon and a word; amber only adds to them.
export const chip=(st,text)=>{const m={near:['circle-alert','border border-amber-300 text-amber-800 dark:border-amber-400/50 dark:text-amber-300'],full:['lock','border border-amber-200 bg-amber-100 text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/20 dark:text-amber-200'],over:['triangle-alert','border border-amber-800 bg-amber-800 text-white dark:border-amber-300 dark:bg-amber-300 dark:text-slate-900']}[st];if(!m)return'';
 return `<span class="inline-flex h-[22px] shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold whitespace-nowrap ${m[1]}">${icon(m[0],'size-3',2.25)}${text??{near:'Running low',full:'At the limit',over:'Over'}[st]}</span>`};
export const bar=(r,s,h='h-1.5')=>{const l=limitOf(r,s),u=s.used[r.key],st=stateOf(r,s);if(l===null||l===0)return'';
 const track=`relative block w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700 ${h}`;const aria=`role="meter" aria-label="${r.label}" aria-valuemin="0" aria-valuemax="${l}" aria-valuenow="${Math.min(u,l)}" aria-valuetext="${words(r,s)}"`;
 if(st==='over'){const at=l/u*100;return `<span ${aria} class="${track}"><span class="absolute inset-y-0 left-0 bg-amber-500 dark:bg-amber-400" style="width:${at}%"></span><span class="absolute inset-y-0 right-0 border-l-2 border-white text-amber-700 dark:border-slate-800 dark:text-amber-300" style="left:${at}%;background:repeating-linear-gradient(135deg,currentColor 0 2px,transparent 2px 5px)"></span></span>`}
 return `<span ${aria} class="${track}"><span class="block h-full rounded-full ${st==='full'?'bg-amber-500 dark:bg-amber-400':'bg-brand-600 dark:bg-brand-400'}" style="width:${u?Math.max(u/l*100,2):0}%"></span></span>`};
export const appName=(a,c='')=>a==='Uploaded files'?`<span class="inline-flex items-center gap-1.5 ${c}">${icon('upload','size-3.5 text-slate-500 dark:text-slate-400')}Uploaded files</span>`:`<span class="inline-flex items-center gap-1.5 ${c}">${logo(a,'size-3.5')}${a}</span>`;
export const mostly=(r,s)=>r.app??BY[s.tier][r.key]?.[0]?.[0];
// Pro's ground, as the Dashboard's Do More with Pro card has it, its second glow indigo (never fuchsia).
export const proGround=(inner,c='')=>`<section aria-label="Upgrade to Pro" class="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-800 text-white ring-1 ring-white/10 ${c}"><span aria-hidden="true" class="pointer-events-none absolute -right-20 -top-24 -z-10 size-64 rounded-full bg-indigo-400/30 blur-3xl"></span><span aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] opacity-[0.08]"></span>${inner}</section>`;
export const WHITE_BTN='inline-flex h-9 max-sm:h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white px-5 text-[13px] font-semibold text-brand-800 shadow-sm whitespace-nowrap';
