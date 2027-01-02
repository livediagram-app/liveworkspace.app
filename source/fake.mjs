// The signed-in space's answers, all invented. Used for the pictures of the page as it is today.
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
export const SPACE={id:'team_hollow',name:'Hollow Lane Studio'};
const GB=1e9,MB=1e6,MIN=60000;
const FREE={spaceMembers:5,automationRunsPerMonth:250,emailToBoardPerMonth:100,formResponsesPerMonth:100,publicRoadmaps:0,publicKnowledgebases:0,calendarFeeds:false,customDomains:false,driveSync:false,githubDiagrams:false,readerInsights:false,personReviews:2,ownRatingScale:false,aiCreditsPerMonth:50,ownAiKey:true,aiKnowledgeHistoryDays:30,imageStorageBytes:500*MB,fileMaxBytes:50*1048576,imageMaxBytes:25*MB,historyDays:7,trashDays:7,walkthroughMaxMs:5*MIN,walkthroughsStored:5,callMinutesPerMonth:1000};
const PRO=n=>({...FREE,spaceMembers:null,automationRunsPerMonth:2000*n,emailToBoardPerMonth:null,formResponsesPerMonth:500*n,publicRoadmaps:null,publicKnowledgebases:null,calendarFeeds:true,customDomains:true,driveSync:true,githubDiagrams:true,readerInsights:true,personReviews:null,ownRatingScale:true,aiCreditsPerMonth:300*n,aiKnowledgeHistoryDays:365,imageStorageBytes:5*GB*n,historyDays:null,trashDays:30,walkthroughMaxMs:30*MIN,walkthroughsStored:250,callMinutesPerMonth:2000*n});
const u=o=>Object.fromEntries(Object.entries(o).map(([k,used])=>[k,{used}]));
export const USAGE={free:u({automationRuns:168,emailToBoard:31,formResponses:100,aiCredits:44,callMinutes:380,publicRoadmaps:0,publicKnowledgebases:0,imageStorageBytes:318*MB,walkthroughsStored:2}),
 pro:u({automationRuns:6240,emailToBoard:486,formResponses:1310,aiCredits:2236,callMinutes:5120,publicRoadmaps:3,publicKnowledgebases:1,imageStorageBytes:21.4*GB,walkthroughsStored:34})};
const names=['Mara Quill','Theo Marsh','Ines Calloway','Jonah Reed','Pia Lindqvist','Omar Saye','Tess Arden','Kit Rowan'];
export async function fake(ctx,{tier='free',role='admin',appearance='light',sub='ok',n:size}={}){
 const n=size||(tier==="free"?3:8), now=Date.UTC(2027,0,19,10);
 const me='user_mara';
 const token=`${b64({alg:'none'})}.${b64({sub:me,kind:'account',name:'Mara Quill',exp:Math.floor(Date.now()/1000)+86400,teams:[{id:'team_mine',name:'Mara’s Space',role:'admin',own:true},{...SPACE,role}]})}.x`;
 const sum=(owner,t,s)=>({owner,tier:t,state:t==='pro'?'active':null,seats:s,currency:t==='pro'?'GBP':null,amount:t==='pro'?6*s:null,periodEnd:t==='pro'?Date.UTC(2027,1,11):null,graceEnds:null,limits:t==='pro'?PRO(s):FREE,usage:USAGE[t]});
 await ctx.addInitScript(a=>{try{for(const k of ['liveworkspace:appearance','liveworkspace.appearance','liveworkspace-appearance'])localStorage.setItem(k,a);localStorage.setItem('liveworkspace.consent','denied')}catch{}},appearance);
 await ctx.route('**/api/**',r=>{const url=new URL(r.request().url()),p=url.pathname;const j=(b,s=200)=>r.fulfill({status:s,contentType:'application/json',body:JSON.stringify(b)});
  if(p==='/api/auth/get-session')return j({user:{id:me,name:'Mara Quill',email:'mara@example.com',createdAt:'2026-03-01'},session:{id:'s'}});
  if(p==='/api/auth/workspace-token')return j({token,kind:'account',sub:me,expiresAt:Date.now()+864e5});
  if(p==='/api/subscription/me'){if(sub==='fail')return j({error:'unavailable'},503);if(sub==='slow')return;
    return j({personal:{...sum('t:team_mine','free',1),members:1,name:'Mara’s Space',role:'admin'},teams:[{...sum('t:'+SPACE.id,tier,n),teamId:SPACE.id,name:SPACE.name,role,members:n}],prices:{currency:'GBP',pro:6,unitAmount:{pro:6},amounts:{pro:6}},provider:'mock'})}
  if(p==='/api/account/teams')return j({teams:[{...SPACE,memberCount:n,role}],invitations:[],own:{id:'team_mine',name:'Mara’s Space',role:'admin',memberCount:1,invitedCount:0,renamed:false},organisations:[]});
  if(/\/api\/account\/teams\/[^/]+\/members/.test(p)||/\/api\/account\/teams\/[^/]+$/.test(p))return j({team:{...SPACE,organisation:null,organisationId:null,myRole:role,myMemberId:'m0',logo:null},members:names.slice(0,n).map((name,i)=>({id:'m'+i,userId:i?'user_'+i:me,email:null,color:['#0369a1','#0f766e','#b45309','#4338ca','#047857','#1d4ed8','#6d28d9','#854d0e'][i],name,role:i?'member':role,status:'joined'})),inviteLink:null});
  if(p.startsWith('/api/index/')){ if(/placement-defaults|inbox|offline-pointers/.test(p))return j({error:'x'},404); return j({items:[],folders:[],teams:[],total:0,counts:{total:size===1?0:38,more:false,apps:{},folders:0},tags:[],notices:[],courses:[],rows:[],next:null})}
  if(p.startsWith('/api/telemetry'))return j({});
  return j({error:'not_found'},404);
 });
}
