import fs from 'fs';import {execFileSync} from 'child_process';import {createRequire} from 'module';const {chromium}=createRequire('/')('playwright');
import * as L from './lib.mjs';import {pages} from './pages.mjs';
const only=process.argv[2]?new RegExp(process.argv[2]):/./;const P=pages().filter(p=>only.test(p.name));
fs.rmSync('html',{recursive:true,force:true});fs.mkdirSync('html');fs.mkdirSync('png',{recursive:true});
function shell(p){const w=p.w===390?390:1440;const key=`now-${p.tier}-${w}-${p.ap}${p.member?'-member':p.n?'-one':''}`;let h=fs.readFileSync(`shell/${key}.html`,'utf8');
 h=h.replace(/<link rel="stylesheet"[^>]*>/g,'').replace(/<style>@font-face[\s\S]*?<\/style>/g,'').replace(/<style type="text\/css">nextjs[\s\S]*?<\/style>/g,'').replace(/<meta[^>]*(token|csrf)[^>]*>/g,'').replace(/ data-nextjs[a-z-]*="[^"]*"/g,'').replace(/<(link|meta)[^>]*(icon|manifest|og:|twitter:|canonical|alternate)[^>]*>/g,'');
 h=h.replace('</head>',`<title>${p.name}</title><link rel="stylesheet" href="usage.css"></head>`).replace(/<title>(?!${p.name})[^<]*<\/title>/,'');
 const i=h.indexOf('role="tabpanel"'),a=h.indexOf('>',i)+1;let d=1,j=a;const re=/<(\/?)div\b[^>]*>/g;re.lastIndex=a;let m;while((m=re.exec(h))){d+=m[1]?-1:1;if(!d){j=m.index;break}}
 h=h.slice(0,a)+p.body.replace(/(\d{1,2}) (January|February)/g,'$1\u00a0$2')+h.slice(j);if(p.ap==='dark'&&!/<html[^>]*class="[^"]*dark/.test(h))h=h.replace(/<html([^>]*)class="/,'<html$1class="dark ');
 return '<!doctype html>'+h}
for(const p of P)fs.writeFileSync(`html/${p.name}.html`,shell(p));
execFileSync('node',['css.cjs',process.cwd()+'/html',process.cwd()+'/html/usage.css'],{stdio:'inherit'});
const b=await chromium.launch();const q=[...P];const problems=[];
await Promise.all([1,2,3,4].map(async()=>{while(q.length){const p=q.shift();const ph=p.w===390;const c=await b.newContext({viewport:{width:p.w,height:ph?844:900},deviceScaleFactor:2,colorScheme:p.ap,isMobile:ph,hasTouch:ph});const g=await c.newPage();await g.goto('file://'+process.cwd()+`/html/${p.name}.html`);await g.evaluate(()=>document.fonts.ready);
 await g.evaluate(()=>{const t=document.querySelector('#space-tab-usage');const l=t?.closest('[role=tablist]');let e=l;while(e&&e!==document.body){if(e.scrollWidth>e.clientWidth+2){e.scrollLeft=t.offsetLeft-180;}e=e.parentElement}});
 const H=await g.evaluate(()=>{const r=document.querySelector('[role=tabpanel]').getBoundingClientRect();return Math.ceil(r.bottom+scrollY+92)});await g.setViewportSize({width:p.w,height:Math.max(H,ph?844:900)});await g.waitForTimeout(250);
 const bad=await g.evaluate(()=>{const out=[];const rgb=s=>{const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});c.fillStyle=s;c.fillRect(0,0,1,1);const d=c.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]};const over=(a,b)=>a.slice(0,3).map((x,i)=>x*a[3]+b[i]*(1-a[3]));const lum=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
  const root=document.querySelector('[role=tabpanel]');if(document.documentElement.scrollWidth>innerWidth+1)out.push('PAGE WIDER '+document.documentElement.scrollWidth);
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const seen=new Set();while(w.nextNode()){const n=w.currentNode,e=n.parentElement;if(!n.data.trim()||seen.has(e))continue;seen.add(e);const r=e.getBoundingClientRect();if(!r.width||r.width<2||getComputedStyle(e).visibility==='hidden'||e.closest('.sr-only'))continue;
   const range=document.createRange();range.selectNodeContents(n);const rr=range.getBoundingClientRect();let clip=e;while(clip&&clip!==root){const cs=getComputedStyle(clip);if(cs.overflow!=='visible'&&clip.tagName!=='svg'){const q=clip.getBoundingClientRect();if(rr.right>q.right+1||rr.left<q.left-1)out.push('CLIPPED '+n.data.slice(0,40))}clip=clip.parentElement}
   if(rr.right>innerWidth)out.push('OFF '+n.data.slice(0,40));
   if(e.closest('.bg-gradient-to-br'))continue;const st=[];let k=e;while(k){const c=rgb(getComputedStyle(k).backgroundColor);if(c[3])st.push(c);if(c[3]===1)break;k=k.parentElement}let bg=[255,255,255];for(const c of st.reverse())bg=over(c,bg);const fg=over(rgb(getComputedStyle(e).color),bg);const [x,y]=[lum(fg),lum(bg)];const cr=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);if(cr<4.5)out.push('CONTRAST '+cr.toFixed(2)+' '+n.data.trim().slice(0,30))}
  return [...new Set(out)]});if(bad.length)problems.push([p.name,bad.slice(0,8)]);
 await g.screenshot({path:`png/${p.name}.png`});await c.close()}}));await b.close();console.log(P.length,'drawn, AUDIT flagged',problems.length);for(const [n,x] of problems)console.log(n,x.join(' | '));
