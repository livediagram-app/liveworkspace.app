import * as L from './lib.mjs';import {pageA} from './a.mjs';import {pageB} from './b.mjs';import {pageC} from './c.mjs';
const S=L.SPACE,GB=1e9,MB=1e6;const u=(t,o)=>({...S[t],used:{...S[t].used,...o}});
export function pages(){const out=[];const add=(name,tier,w,ap,body,x={})=>out.push({name:`${name}-${w}-${ap}`,tier,w,ap,body,...x});
 for(const ap of ['light','dark'])for(const t of ['free','pro']){
  for(const w of [1440,390,1920])add(`a-one-page-${t}`,t,w,ap,pageA(S[t]));
  for(const w of [1440,390]){add(`b-pick-one-${t}`,t,w,ap,pageB(S[t]));add(`c-this-month-${t}`,t,w,ap,pageC(S[t]))}
  add(`b-pick-one-${t}-detail`,t,390,ap,pageB(S[t],{detail:1}))}
 for(const ap of ['light','dark'])for(const w of [1440,390])add('c-this-month-free-try-pro','free',w,ap,pageC(S.free,{tryPro:1}));
 const fine=u('free',{forms:42,ai:19});
 const ST=[['01-all-fine','free',fine,{}],['02-one-near','free',u('free',{forms:42}),{}],['03-one-at','free',u('free',{ai:19}),{}],['04-one-over','free',u('free',{forms:42,ai:19,files:1240*MB}),{}],
  ['05-pro-unlimited','pro',u('pro',{ai:1180}),{}],['06-new-and-empty','free',{...S.free,n:1,used:{members:1,runs:0,email:0,forms:0,roadmaps:0,kbs:0,ai:0,files:0,walk:0,calls:0}},{empty:1},{n:1}],
  ['07-loading','free',fine,{loading:1}],['08-offline','free',S.free,{offline:1}],['09-failed','free',S.free,{failed:1}],['10-part-missing','free',fine,{partial:1}],['11-member-not-admin','free',S.free,{member:1},{member:1}],['13-offline-nothing-held','free',S.free,{failed:1,cold:1}],['12-row-open','free',S.free,{open:'ai'}]];
 for(const [n,t,s,o,x] of ST)for(const [w,ap] of [[1440,'light'],[1440,'dark'],[390,'light'],[390,'dark']])add(`states-${n}`,t,w,ap,pageA(s,o),x);
 return out}
