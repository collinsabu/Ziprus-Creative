import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff,contentDrafts} from "@/lib/creative-communication";
import {orderRequests} from "@/lib/order-requests";
import {ideaRequests} from "@/lib/idea-requests";
import {quotations,proofs,gbp} from "@/lib/customer-projects";
import {emailConversations} from "@/lib/creative-email";
import {jobs} from "@/lib/creative-jobs";
import {purchases} from "@/lib/creative-procurement";
import {jobFinances,ukToday} from "@/lib/creative-finance";
import {tasks,taskDay} from "@/lib/hannah-tasks";
import {memoryCollection} from "@/lib/hannah-business-memory";
import {ukDayStart} from "@/lib/hannah-calendar";
import {validSchedulerAuth} from "@/lib/marketing-campaign-scheduler";
import {reportsRoot,reportPeriod,type ReportKind,type ReportQuestion} from "@/lib/hannah-report-types";
import type {ManagementSource} from "@/lib/hannah-management-questions";
type Metric={key:string;label:string;value:number|null;money?:boolean;href:string};
type Section={title:string;scope:string;metrics:Metric[]};
type Recommendation={title:string;detail:string;href:string};
type Objective={id:string;title:string;completed:number;total:number};
type Report={_id:string;kind:ReportKind;day:string;from:string;to:string;generatedAt:Date;source:"manual"|"cron";sections:Section[];objectives:Objective[]|null;seo:{day:string;createdAt:Date;google:{state:string;clicks:number|null;impressions:number|null;start:string|null;end:string|null};bing:{state:string;clicks:number|null;impressions:number|null;start:string|null;end:string|null}}|null;seoState:"available"|"no-report"|"unavailable";recommendations:Recommendation[];partial:boolean};
const comm="/admin?section=communication",taskRoot="/admin?section=assistant&view=tasks",seoRoot=comm+"&view=seo&kind=hannah-reports";
const reports=async()=>(await getDatabase()).collection<Report>("creative_hannah_management_reports");
const metric=(key:string,label:string,href:string,value:number|null,money=false):Metric=>({key,label,href,value,...(money?{money:true}:{})});
export const displayReportMetric=(m:Metric)=>m.value===null?"Unavailable":m.money?gbp(m.value):m.value.toLocaleString("en-GB");
async function count(key:string,label:string,href:string,fn:()=>Promise<number>){try{return metric(key,label,href,await fn());}catch{return metric(key,label,href,null);}}
async function money(key:string,label:string,href:string,fn:()=>Promise<number>){try{return metric(key,label,href,await fn(),true);}catch{return metric(key,label,href,null,true);}}
async function readObjectives(){
 const c=await memoryCollection(),o=await c.find({kind:"objective",status:"active"},{projection:{title:1}}).sort({updatedAt:-1}).limit(200).toArray(),ids=o.map(v=>v._id);
 const rows=await (await tasks()).aggregate<{_id:{objectiveId:string;status:string};count:number}>([{$match:{objectiveId:{$in:ids},status:{$ne:"cancelled"}}},{$group:{_id:{objectiveId:"$objectiveId",status:"$status"},count:{$sum:1}}}]).toArray();
 return o.map(v=>{const r=rows.filter(x=>x._id.objectiveId===v._id);return {id:v._id,title:v.title,completed:r.filter(x=>x._id.status==="completed").reduce((n,x)=>n+x.count,0),total:r.reduce((n,x)=>n+x.count,0)};});
}
async function readSeo(){
 // Explicitly reuse a dated, saved report. Do not call provider APIs under cron auth.
 type SeoRow=NonNullable<Report["seo"]>&{_id:string};
 try{const row=await (await getDatabase()).collection<SeoRow>("creative_hannah_seo_daily").findOne({},{sort:{day:-1},projection:{day:1,createdAt:1,"google.state":1,"google.clicks":1,"google.impressions":1,"google.start":1,"google.end":1,"bing.state":1,"bing.clicks":1,"bing.impressions":1,"bing.start":1,"bing.end":1}});return {seo:row?{day:row.day,createdAt:row.createdAt,google:row.google,bing:row.bing}:null,seoState:row?"available" as const:"no-report" as const};}catch{return {seo:null,seoState:"unavailable" as const};}
}
function advise(sections:Section[]):Recommendation[]{
 const metrics=sections.flatMap(s=>s.metrics),v=(key:string)=>metrics.find(m=>m.key===key),out:Recommendation[]=[];
 const add=(key:string,title:string,detail:string)=>{const m=v(key);if(m?.value!=null&&m.value>0)out.push({title,detail:m.value.toLocaleString("en-GB")+" · "+detail,href:m.href});};
 add("tasksOverdue","Resolve overdue management tasks","Review deadlines, blockers and next actions.");
 add("jobsOverdue","Review overdue project deliveries","Confirm status and realistic next steps before promising delivery.");
 add("followups","Follow up outstanding customer conversations","Review original conversation and follow-up date.");
 add("newRequests","Review new website requests","Qualify requirements and prepare the appropriate response.");
 add("blocked","Unblock management tasks","Review recorded progress notes.");
 add("supplierLate","Review outstanding supplier deadlines","Verify supplier status before communicating commitments.");
 add("billingOverdue","Review overdue internal billing","Check records and confirm any follow-up before sending.");
 add("proofs","Review artwork approval workload","Confirm customer approval status.");
 add("postsDue","Review planned content due","Check content and channel before publishing manually.");
 if(metrics.some(m=>m.value===null))out.push({title:"Check unavailable reporting sources",detail:"Missing records are not treated as zero. Review the original workspaces before making decisions.",href:reportsRoot});
 if(!out.length)out.push({title:"Review the next business priorities",detail:"No flagged items in the available checks. Review objectives and prepare upcoming outreach.",href:taskRoot});
 return out.slice(0,10);
}
export async function generateBusinessReport(kind:ReportKind,auth?:string){
 const cron=!!auth&&validSchedulerAuth(auth);
 if(process.env.VERCEL_ENV!=="production"||(auth&&!cron)||(!cron&&!await communicationStaff()))throw Error("Forbidden");
 if(kind!=="daily"&&kind!=="weekly")throw Error("Invalid report kind");
 const generatedAt=new Date(),today=ukToday(),{from,to}=reportPeriod(today,kind),range={$gte:ukDayStart(from),$lt:ukDayStart(taskDay(to,1))},activeTask={status:{$in:["open","in-progress","blocked"] as ("open"|"in-progress"|"blocked")[]}},activeJob={status:{$nin:["completed","cancelled"] as ("completed"|"cancelled")[]}},activePurchase={status:{$nin:["received","cancelled"] as ("received"|"cancelled")[]}},past={$gte:"2000-01-01",$lt:today},due={$gte:"2000-01-01",$lte:today};
 const sales=Promise.all([
 count("enquiries","Website enquiry records",comm+"&view=inbox",async()=> (await ideaRequests()).countDocuments({createdAt:range})),
 count("orders","Shop order requests","/admin?section=orders",async()=> (await orderRequests()).countDocuments({createdAt:range})),
 count("accepted","Accepted quotations (current status)","/admin?section=quotations",async()=> (await quotations()).countDocuments({status:"accepted",respondedAt:range})),
 money("acceptedValue","Accepted quotation value","/admin?section=quotations",async()=>{const rows=await (await quotations()).aggregate<{total:number}>([{$match:{status:"accepted",respondedAt:range}},{$group:{_id:null,total:{$sum:"$totalPence"}}}]).toArray();return rows[0]?.total||0;}),
 count("apiPosts","API-published social records",comm+"&view=social",async()=> (await contentDrafts()).countDocuments({status:"published-api",publishedAt:range})),
 count("manualPosts","Manually recorded publications",comm+"&view=social",async()=> (await contentDrafts()).countDocuments({status:"published-manually",publishedAt:range})),
 count("jobsDone","Jobs currently completed in period","/admin?section=jobs",async()=> (await jobs()).countDocuments({status:"completed",completedAt:range})),
 count("tasksDone","Tasks currently completed in period",taskRoot,async()=> (await tasks()).countDocuments({status:"completed",completedDay:{$gte:from,$lte:to}})),
 money("receipts","Recorded payments dated in period","/admin?section=finance",async()=>{const r=await (await jobFinances()).aggregate<{total:number}>([{$unwind:"$entries"},{$match:{"entries.kind":"payment","entries.voidedAt":null,"entries.date":{$gte:from,$lte:to}}},{$group:{_id:null,total:{$sum:"$entries.amountPence"}}}]).toArray();return r[0]?.total||0;})
 ]);
 const workload=Promise.all([
 count("tasksOpen","Outstanding management tasks",taskRoot,async()=> (await tasks()).countDocuments(activeTask)),
 count("tasksDue","Management tasks due today",taskRoot+"&category=today",async()=> (await tasks()).countDocuments({...activeTask,dueDate:today})),
 count("tasksOverdue","Overdue management tasks",taskRoot+"&category=overdue",async()=> (await tasks()).countDocuments({...activeTask,dueDate:past})),
 count("blocked","Blocked tasks",taskRoot+"&category=blocked",async()=> (await tasks()).countDocuments({status:"blocked"})),
 count("followups","Customer follow-ups due",comm+"&view=inbox&kind=conversations&status=due",async()=> (await emailConversations()).countDocuments({status:{$in:["open","waiting"]},followUpDate:due})),
 count("newRequests","New website requests awaiting review",comm+"&view=inbox&status=new",async()=>{const a=await Promise.all([(await ideaRequests()).countDocuments({status:"new"}),(await orderRequests()).countDocuments({status:"new"})]);return a[0]+a[1];}),
 count("quotesAwaiting","Unexpired quotations awaiting response","/admin?section=quotations",async()=> (await quotations()).countDocuments({status:"awaiting",expiresAt:{$gt:generatedAt}})),
 count("jobsActive","Active jobs","/admin?section=jobs",async()=> (await jobs()).countDocuments(activeJob)),
 count("jobsOverdue","Overdue jobs","/admin?section=jobs&status=overdue",async()=> (await jobs()).countDocuments({...activeJob,dueDate:past})),
 count("supplierLate","Overdue supplier records","/admin?section=procurement",async()=> (await purchases()).countDocuments({...activePurchase,dueDate:past})),
 count("proofs","Artwork awaiting approval","/admin?section=designs",async()=> (await proofs()).countDocuments({status:"awaiting"})),
 count("postsDue","Manual social plans due",comm+"&view=social&status=due",async()=> (await contentDrafts()).countDocuments({status:"planned",plannedDate:due}))
 ]);
 const finance=async()=>{try{
 const r=await (await jobFinances()).aggregate<{billed:number;paid:number;outstanding:number;overdue:number}>([{$project:{totalPence:1,dueDate:1,paid:{$sum:{$map:{input:{$filter:{input:{$ifNull:["$entries",[]]},as:"e",cond:{$and:[{$eq:["$$e.kind","payment"]},{$eq:[{$ifNull:["$$e.voidedAt",null]},null]}]}}},as:"e",in:"$$e.amountPence"}}}}},{$group:{_id:null,billed:{$sum:"$totalPence"},paid:{$sum:"$paid"},outstanding:{$sum:{$subtract:["$totalPence","$paid"]}},overdue:{$sum:{$cond:[{$and:[{$gte:["$dueDate","2000-01-01"]},{$lt:["$dueDate",today]},{$gt:["$totalPence","$paid"]}]},1,0]}}}}]).toArray();
 return [metric("billed","Internal billing total","/admin?section=finance",r[0]?.billed||0,true),metric("allReceipts","Recorded receipts total","/admin?section=finance",r[0]?.paid||0,true),metric("balance","Net outstanding internal balance","/admin?section=finance",r[0]?.outstanding||0,true),metric("billingOverdue","Overdue billing records","/admin?section=finance",r[0]?.overdue||0)];
 }catch{return [metric("billed","Internal billing total","/admin?section=finance",null,true),metric("allReceipts","Recorded receipts total","/admin?section=finance",null,true),metric("balance","Net outstanding internal balance","/admin?section=finance",null,true),metric("billingOverdue","Overdue billing records","/admin?section=finance",null)];}};
 const [activity,current,financial,objectives,seoResult]=await Promise.all([sales,workload,finance(),readObjectives().catch(()=>null),readSeo()]);
 const sections:Section[]=[{title:"Period performance",scope:from+" to "+to+" inclusive · UK dates; reflects currently recorded statuses, not immutable historical events. Enquiries and order requests are not confirmed sales; accepted quotes are not receipts. Payments are recorded entries, not independently verified bank receipts.",metrics:activity},{title:"Current workload",scope:"As checked on "+today+" UK, not period totals.",metrics:current},{title:"Current internal finance",scope:"All recorded internal billing; not formal issued invoices, turnover or profit.",metrics:financial}];
 const partial=sections.some(s=>s.metrics.some(m=>m.value===null))||objectives===null||seoResult.seoState==="unavailable"||!!seoResult.seo&&(seoResult.seo.google.state!=="available"||seoResult.seo.bing.state!=="available");
 const report:Report={_id:kind+":"+to,kind,day:today,from,to,generatedAt,source:cron?"cron":"manual",sections,objectives,...seoResult,recommendations:advise(sections),partial};
 await (await reports()).replaceOne({_id:report._id},report,{upsert:true});
 return {status:partial?"partial":"generated",kind,from,to};
}
export async function reportHistory(){
 if(!await communicationStaff())throw Error("Forbidden");
 const c=await reports(),[daily,weekly]=await Promise.all([c.find({kind:"daily"}).sort({to:-1}).limit(30).toArray(),c.find({kind:"weekly"}).sort({to:-1}).limit(12).toArray()]);
 return {daily,weekly};
}
export async function reportAnswer(q:ReportQuestion):Promise<ManagementSource[]>{
 const h=await reportHistory(),r=q==="report-weekly"?h.weekly[0]:h.daily[0];
 if(!r)return [{label:"Saved management report",status:"unavailable",detail:"No saved report for this category. Generate one from the management reports workspace.",items:[{title:"Management reports",detail:"Open reports",href:reportsRoot}]}];
 const detail=r.from+" to "+r.to+" UK · saved "+r.generatedAt.toLocaleString("en-GB",{timeZone:"Europe/London"})+" UK; historical snapshot.";
 const rec:ManagementSource={label:"Recommended priorities",status:"ok",detail:"Rules-based recommendations from available saved records. "+detail,items:r.recommendations.map(v=>({title:v.title,detail:v.detail,href:v.href}))};
 if(q==="report-priorities")return [rec];
 return [...r.sections.map(s=>({label:s.title,status:s.metrics.some(m=>m.value===null)?"partial" as const:"ok" as const,detail:detail+" "+s.scope,items:s.metrics.map(m=>({title:m.label,detail:displayReportMetric(m),href:m.href}))})),{label:"Saved objective progress",status:r.objectives===null?"unavailable":"ok",detail:"Current recorded task completion at generation, not achievement of objectives.",items:(r.objectives||[]).slice(0,12).map(o=>({title:o.title,detail:o.completed+" of "+o.total+" non-cancelled linked tasks completed",href:"/admin?section=assistant&view=memory&item="+o.id+"#memory-record"}))},{label:"Saved SEO reference",status:r.seo? r.seo.google.state==="available"&&r.seo.bing.state==="available"?"ok":"partial":"unavailable",detail:r.seo?"SEO snapshot from "+r.seo.day+"; provider dates differ from business reporting period.":"No usable saved SEO reference.",items:r.seo?[{title:"Google search",detail:(r.seo.google.clicks??"Unavailable")+" clicks · "+(r.seo.google.start||"—")+" to "+(r.seo.google.end||"—"),href:seoRoot},{title:"Bing search",detail:(r.seo.bing.clicks??"Unavailable")+" clicks · "+(r.seo.bing.start||"—")+" to "+(r.seo.bing.end||"—"),href:seoRoot}]:[]},rec];
}
