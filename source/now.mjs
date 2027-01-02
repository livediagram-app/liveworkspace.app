import {createRequire} from 'module';const {chromium}=createRequire('/')('playwright');import {fake,SPACE} from './fake.mjs';import fs from 'fs';
const b=await chromium.launch();
const jobs=[];for(const tier of ['free','pro'])for(const ap of ['light','dark'])for(const [w,h] of [[1440,900],[1920,1080],[390,844]])jobs.push({tier,ap,w,h});
jobs.push({tier:'free',ap:'light',w:1440,h:900,role:'member'});jobs.push({tier:'free',ap:'light',w:1440,h:900,sub:'fail'});const X=[];for(const ap of ['light','dark'])for(const [w,h] of [[1440,900],[390,844]]){X.push({tier:'free',ap,w,h,role:'member',shellOnly:1});X.push({tier:'free',ap,w,h,n:1,shellOnly:1})}if(process.argv[2]==='shells')jobs.length=0;jobs.push(...X);
async function run(j){const c=await b.newContext({viewport:{width:j.w,height:j.h},colorScheme:j.ap,deviceScaleFactor:2,isMobile:j.w===390,hasTouch:j.w===390});await fake(c,{...j,appearance:j.ap});const p=await c.newPage();
 await p.goto('http://localhost:3000/explorer/team?id='+SPACE.id+'&tab=usage',{timeout:60000});
 if(j.sub)await p.waitForTimeout(6000);else await p.waitForSelector('[data-space-usage]',{timeout:40000});
 await p.evaluate(()=>document.fonts.ready);await p.addStyleTag({content:'nextjs-portal{display:none!important}'});await p.waitForTimeout(700);
 const n=`now-${j.tier}-${j.w}-${j.ap}${j.role?'-member':''}${j.n?'-one':''}${j.sub?'-service-failed':''}`;
 if(!j.sub&&j.w!==1920){const html=await p.evaluate(()=>{document.querySelectorAll('script,nextjs-portal,link[rel=preload],next-route-announcer').forEach(e=>e.remove());return document.documentElement.outerHTML});fs.writeFileSync(`shell/${n}.html`,html);}
 if(j.shellOnly&&!(j.role&&j.w===1440&&j.ap==='light')){await c.close();return}
 const H=await p.evaluate(()=>{const r=document.querySelector('[role=tabpanel]').getBoundingClientRect();return Math.ceil(r.bottom+scrollY+92)});await p.setViewportSize({width:j.w,height:Math.min(Math.max(H,j.h),5200)});await p.waitForTimeout(250);
 await p.screenshot({path:`out/${n}.png`,fullPage:true});console.log(n,p.url().slice(21));await c.close();}
const q=[...jobs];await Promise.all([1,2,3,4].map(async()=>{while(q.length){const j=q.shift();try{await run(j)}catch(e){console.log('FAIL',JSON.stringify(j),e.message.slice(0,150))}}}));await b.close();
