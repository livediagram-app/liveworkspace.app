// The script a page with a video or an embed carries (docs/specs/030-site/video-and-embeds.md "What loads, and when"):
// it turns each still's link into a player in place, where the page may hold one. A free address is sandboxed with an
// origin of its own (`self.origin` is "null") and a frame inside inherits that, so there only a video file of the
// site's own plays and every other link stays a link to a new tab. Nothing is asked of anyone before a press, but for
// an embed set to load as it nears, and our own files' names, from the site itself (`data-ask`), which is how a page knows one
// has gone. An app that doesn't answer is not that: its cover stays, a link. Opened large, focus stays on Close: a frame with it would keep Escape to itself. No third-party code; no inline style but a player's shape.

/** Each frame's own sandbox and permissions, by what it shows. None may move the page. */
export const FRAME_RULES = {
  youtube: {
    sandbox: 'allow-scripts allow-same-origin allow-presentation',
    allow: 'autoplay; fullscreen; picture-in-picture; encrypted-media',
  },
  vimeo: {
    sandbox: 'allow-scripts allow-same-origin allow-presentation',
    allow: 'autoplay; fullscreen; picture-in-picture; encrypted-media',
  },
  web: { sandbox: 'allow-scripts allow-same-origin allow-forms', allow: 'fullscreen' },
  // A link inside our own document opens a tab of its own, which is the only way it can: the page can't be moved.
  file: {
    sandbox: 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox',
    allow: 'fullscreen',
  },
} as const;

/** What one of our own apps' embeds tells the page it is in when its file is no longer there. */
export const EMBED_GONE_MESSAGE = 'liveworkspace:embed-gone';
/** And when it is showing it: a frame's `load` comes for an app's error page too. */
export const EMBED_READY_MESSAGE = 'liveworkspace:embed-ready';

/** How long one of our own files may take before its cover comes back, as a link to its own page. */
export const EMBED_LATE_MS = 10_000;

const SOURCE = `(()=>{
const D=document,W=window,BOX=self.origin==='null',RULES=__RULES__;
const all=(s,r=D)=>[...r.querySelectorAll(s)],el=(t,c)=>{const e=D.createElement(t);if(c)e.className=c;return e};
const here=g=>g.dataset.v&&(!BOX||g.dataset.v==='file'&&!g.dataset.f);
const playing=new Map();
const gone=(box,video)=>{if(box.querySelector('.ls-md-gone'))return;const p=el('div','ls-md-gone'),b=el('b'),s=el('span');p.setAttribute('role','status');b.textContent=video?"This video isn't available":"This isn't available any more";s.textContent=video?'It may have been removed or made private.':'What was here has been moved or is no longer shared.';p.append(b,s);stop(box);const root=box.closest('.ls-emb');if(root){for(const a of same(root))plain(a).removeAttribute('href');for(const x of all('.ls-emb-bar,.ls-emb-own,.ls-emb-top',root))x.remove();delete root.dataset.soon}box.replaceChildren(p)};
const same=root=>{const g=root.querySelector('a[data-f]');return g?all('a[data-f]').filter(a=>a.dataset.f===g.dataset.f):[]};
const plain=a=>{a.removeAttribute('role');a.target='_blank';delete a.dataset.v;return a};
const ready=box=>{delete box.dataset.busy;box.dataset.on=''};
const stop=box=>{const f=playing.get(box);if(f){f.remove();playing.delete(box)}delete box.dataset.on;delete box.dataset.busy};
const captions=async(v,g)=>{try{const at=g.dataset.vtt,pre=g.getAttribute('href').split('/_media/')[0];const t=await(await fetch(at.startsWith('/')?pre+at:at)).text();const k=v.addTextTrack('captions',g.dataset.name||'Captions','en');k.mode='showing';const n=x=>x.trim().split(' ')[0].split(':').reduce((a,b)=>a*60+parseFloat(b),0);for(const block of t.replace(/\\r/g,'').split('\\n\\n')){const l=block.split('\\n'),i=l.findIndex(x=>x.includes('-->'));if(i<0)continue;const[a,b]=l[i].split('-->');k.addCue(new VTTCue(n(a),n(b),l.slice(i+1).join('\\n')))}}catch{}};
const player=(g,box)=>{const d=g.dataset,file=d.v==='file'&&!d.f;const e=el(file?'video':'iframe','ls-md-play');if(file){e.controls=true;e.playsInline=true;e.preload='auto';e.src=g.getAttribute('href')+(d.at?'#t='+d.at:'');e.setAttribute('aria-label',d.name);if(d.vtt)captions(e,g);e.addEventListener('loadedmetadata',()=>ready(box),{once:true});e.addEventListener('error',()=>gone(box,true),{once:true})}else{const r=RULES[d.v];e.title=d.name;e.setAttribute('sandbox',r.sandbox);e.allow=r.allow;e.referrerPolicy='strict-origin-when-cross-origin';e.src=d.f+(d.v==='youtube'?'&origin='+encodeURIComponent(location.origin):'');e.addEventListener('load',()=>{if(d.v!=='file')ready(box);if(d.v==='youtube')for(const x of['{"event":"listening","id":1,"channel":"widget"}','{"event":"command","func":"addEventListener","args":["onError"],"id":1,"channel":"widget"}'])e.contentWindow.postMessage(x,'https://www.youtube-nocookie.com');if(d.v==='vimeo')e.contentWindow.postMessage('{"method":"addEventListener","value":"error"}','https://player.vimeo.com')})}return e};
const open=(g,box,focus=true)=>{stop(box);box.dataset.busy='';const e=player(g,box);playing.set(box,e);box.append(e);if(e.play)e.play().catch(()=>{});else if(g.dataset.v==='file')setTimeout(()=>{if(playing.get(box)!==e||'on'in box.dataset)return;const root=box.closest('.ls-emb');if(root){delete root.dataset.soon;plain(g)}else ready(box)},LATE);if(focus)e.focus({preventScroll:true})};
const large=g=>{const m=el('dialog','ls-md-big'),b=el('button'),box=el('div'),src=g.closest('.ls-md,.ls-emb-box');m.setAttribute('aria-label',g.dataset.name);b.type='button';b.textContent='Close';if(src&&src.clientHeight>src.clientWidth)box.style.setProperty('--ls-big','9/16');b.addEventListener('click',()=>m.close());m.addEventListener('click',e=>{if(e.target===m)m.close()});m.addEventListener('close',()=>{stop(box);m.remove();g.focus()});m.append(b,box);D.body.append(m);m.showModal();b.focus();open(g,box,false)};
const ask=async root=>{const at=root.dataset.ask;let r;delete root.dataset.ask;try{r=await(await fetch(at)).json()}catch{return}const box=root.querySelector('.ls-emb-box');if(r.gone)gone(box);else if(r.name){for(const x of all('[data-file]',root))x.textContent=r.name;for(const a of same(root))if('unnamed'in a.dataset){a.dataset.name=r.name;const f=playing.get(box);if(f)f.title=r.name}}};
const boxOf=g=>g.closest('.ls-emb-box')||g.closest('.ls-md');
const swap=g=>{const list=g.closest('[data-list]');if(!list)return g;const main=list.querySelector('.ls-md-item'),own=g.closest('.ls-md-item');if(!main||!own||main===own)return g;const a=main.querySelector('.ls-md'),b=own.querySelector('.ls-md');stop(a);const x=[...a.childNodes],y=[...b.childNodes];a.replaceChildren(...y);b.replaceChildren(...x);const w=i=>all('.ls-text',i);const p=w(main),q=w(own);for(let i=0;i<Math.min(p.length,q.length,2);i++){const t=[...p[i].childNodes];p[i].replaceChildren(...q[i].childNodes);q[i].replaceChildren(...t)}return a.querySelector('.ls-md-go')};
const press=(g,e)=>{if(!here(g)||e.button>0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();if(g.classList.contains('ls-md-ch')){const f=D.querySelector('.ls-md:has([data-of="'+CSS.escape(g.dataset.of)+'"])')||g.closest('.ls-in').querySelector('.ls-md');if(f){f.scrollIntoView({block:'nearest'});open(g,f)}return}const at=swap(g);const box=at.matches('.ls-md-go,.ls-emb-go')?boxOf(at):null;const low=box&&box.clientHeight<(box.classList.contains('ls-emb-box')?260:200);if(!box||low||'big'in at.dataset)large(at);else open(at,box)};
if(!BOX)D.documentElement.dataset.media='here';
for(const g of all('a[data-v]')){if(!here(g))continue;g.setAttribute('role','button');g.removeAttribute('target');if(g.classList.contains('ls-md-go'))g.setAttribute('aria-label','Play '+g.dataset.name);g.addEventListener('click',e=>press(g,e));g.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();g.click()}})}
for(const i of all('.ls-emb img'))i.addEventListener('error',()=>i.remove());
const near=box=>{const t=box.closest('[data-tabs]')||box.parentNode.parentNode,g=!BOX&&box.querySelector('[data-near]');for(const x of all('[data-ask]',t))if(t.dataset.tabs!==undefined||x.contains(box))ask(x);if(g)open(g,box,false)};
if('IntersectionObserver'in W){const io=new IntersectionObserver(l=>{for(const i of l)if(i.isIntersecting){io.unobserve(i.target);near(i.target)}},{rootMargin:'400px 0px'});for(const g of all('.ls-emb-go'))io.observe(boxOf(g))}else for(const x of all('[data-ask]'))ask(x);
W.addEventListener('message',e=>{for(const[box,f]of playing){if(!f.contentWindow||e.source!==f.contentWindow||e.origin!==new URL(f.src).origin)continue;let m=e.data;if(typeof m==='string'){try{m=JSON.parse(m)}catch{return}}if(!m)return;if(m.type==='__GONE__')gone(box,false);else if(m.type==='__READY__')ready(box);else if(m.event==='onError'&&[2,5,100,101,150].includes(Number(m.info))||e.origin==='https://player.vimeo.com'&&m.event==='error'&&['NotFoundError','PrivacyError','PasswordError'].includes(m.data&&m.data.name))gone(box,true)}});
let n=0;for(const t of all('[data-tabs]')){const items=all(':scope>.ls-md-item',t);if(items.length<2)continue;const bar=el('div','ls-md-tabs');bar.setAttribute('role','tablist');const id='ls-tab-'+n++;const btns=items.map((it,i)=>{const b=el('button');b.type='button';b.id=id+'-'+i;b.textContent=(it.querySelector('.ls-text')||{}).textContent||'Embed '+(i+1);b.setAttribute('role','tab');it.id=it.id||id+'-p'+i;it.setAttribute('role','tabpanel');it.setAttribute('aria-labelledby',b.id);b.setAttribute('aria-controls',it.id);b.addEventListener('click',()=>show(i));return b});const show=i=>btns.forEach((b,j)=>{b.setAttribute('aria-selected',String(j===i));b.tabIndex=j===i?0:-1;items[j].hidden=j!==i});bar.addEventListener('keydown',e=>{const k={ArrowRight:1,ArrowLeft:-1}[e.key];const at=btns.indexOf(D.activeElement);const to=k?(at+k+btns.length)%btns.length:e.key==='Home'?0:e.key==='End'?btns.length-1:-1;if(at<0||to<0)return;e.preventDefault();show(to);btns[to].focus()});bar.append(...btns);t.prepend(bar);t.classList.add('ls-md-tabbed');show(0)}
})();
`;

export const MEDIA_JS = SOURCE.replace('__RULES__', JSON.stringify(FRAME_RULES))
  .replace('__GONE__', EMBED_GONE_MESSAGE)
  .replace('__READY__', EMBED_READY_MESSAGE)
  .replace('LATE', String(EMBED_LATE_MS))
  .replace(/\n/g, '');
