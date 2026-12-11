import "server-only";
import {communicationStaff,channels,contentDrafts} from "@/lib/creative-communication";
import {marketingPerformance} from "@/lib/creative-marketing-performance";
import {campaignAnalytics} from "@/lib/marketing-campaign-analytics";
import {seoReportHistory} from "@/lib/hannah-seo-reports";
import {socialPerformance} from "@/lib/creative-social-performance";
import {youtubeAnalytics} from "@/lib/creative-youtube";
import {searchConsoleReport,googleAnalyticsReport} from "@/lib/google-reporting";
import {bingSeoAggregate} from "@/lib/hannah-seo-intelligence";
import {linkAnalytics} from "@/lib/campaign-link-stats";
const root="/admin?section=communication";
type Action={priority:"attention"|"review";title:string;detail:string;href:string};
const safe=async<T>(fn:()=>Promise<T>):Promise<T|null>=>{try{return await fn();}catch{return null;}};
async function publishingRecords(){
 const col=await contentDrafts();
 const rows=await col.aggregate<{_id:{channel:string;status:string};count:number}>([{$group:{_id:{channel:"$channel",status:"$status"},count:{$sum:1}}}]).toArray();
 const count=(channel:string,status:string)=>rows.find(r=>r._id.channel===channel&&r._id.status===status)?.count||0;
 return channels.map(c=>({id:c.id,name:c.name,draft:count(c.id,"draft"),planned:count(c.id,"planned"),scheduled:count(c.id,"scheduled"),manual:count(c.id,"published-manually"),confirmed:count(c.id,"published-api"),review:count(c.id,"publication-uncertain")+count(c.id,"publishing")}));
}
export async function marketingIntelligence(period:7|30,live=false){
 const staff=await communicationStaff();if(!staff)throw Error("Forbidden");
 const [activity,campaigns,seo,publishing,links,meta,yt,g,a,b]=await Promise.all([
 safe(()=>marketingPerformance(period)),safe(()=>campaignAnalytics()),safe(()=>seoReportHistory()),safe(publishingRecords),safe(()=>linkAnalytics(period)),
 live?safe(socialPerformance):Promise.resolve(null),
 live&&staff.role==="owner"?safe(()=>youtubeAnalytics(7)):Promise.resolve(null),
 live?safe(()=>searchConsoleReport(7)):Promise.resolve(null),live?safe(()=>googleAnalyticsReport(7)):Promise.resolve(null),safe(bingSeoAggregate)
 ]);
 const recent=seo?.daily[0],actions:Action[]=[];
 const add=(priority:Action["priority"],title:string,detail:string,href:string)=>actions.push({priority,title,detail,href});
 if(!activity)add("attention","Business activity unavailable","Check internal data access. No activity counts assumed.",root);
 else{
 if(activity.dueReplies)add("attention","Customer follow-ups due",activity.dueReplies+" recorded conversations need follow-up.",root+"&view=inbox&kind=conversations&status=due");
 if(activity.newIdeas+activity.newOrders)add("attention","Review new website requests",(activity.newIdeas+activity.newOrders)+" requests have new status.",root+"&view=inbox&status=new");
 if(activity.awaiting)add("review","Review outstanding quotations",activity.awaiting+" unexpired quotations awaiting customer response. Review each case before contacting customers.","/admin?section=quotations&status=awaiting");
 if(activity.duePosts)add("review","Review planned manual posts",activity.duePosts+" recorded planned posts are due.",root+"&view=social&status=due");
 if(activity.held)add("review","Review held email campaigns",activity.held+" campaigns held; confirm audience and delivery readiness.",root+"&view=campaigns");
 }
 if(!publishing)add("attention","Publishing records unavailable","Open the social workspace for diagnostics.",root+"&view=social");
 else {const uncertain=publishing.reduce((n,p)=>n+p.review,0);if(uncertain)add("attention","Check unresolved social publishing",uncertain+" publishing or uncertain records. Verify provider outcome before retrying.",root+"&view=social");}
 if(!campaigns)add("attention","Email reporting unavailable","Check the campaign dashboard.",root+"&view=campaigns&kind=analytics");
 else{
 const t=campaigns.totals;
 if(t.uncertain)add("attention","Investigate unresolved email delivery",t.uncertain+" unresolved recipient attempts across recorded campaigns. Verify before retrying.",root+"&view=campaigns&kind=analytics");
 if(t.bounced||t.complained||t.suppressed)add("review","Review audience and suppression",t.bounced+" bounce, "+t.complained+" complaint and "+t.suppressed+" suppression records; counts may overlap. Do not re-add excluded contacts.",root+"&view=campaigns&kind=analytics");
 if(!t.accepted)add("review","Prepare a small consent-checked email pilot","No accepted live recipient records. Check internal test evidence and audience relevance first.",root+"&view=campaigns");
 }
 if(!recent)add("review","Generate the first SEO report","No saved daily SEO report; open Hannah SEO Reports.",root+"&view=seo&kind=hannah-reports");
 else{
 if(Date.now()-recent.createdAt.getTime()>36*3600000)add("attention","SEO report is overdue","Latest saved report is older than 36 hours. Review schedule and source access.",root+"&view=seo&kind=hannah-reports");
 for(const alert of recent.alerts.slice(0,6))add(alert.severity,alert.title,alert.detail+" (Saved SEO report "+recent.day+")",alert.href);
 }
 if(live){
 if(!g||g.status!=="connected")add("attention","Google Search Console unavailable","Check the reporting connection.",root+"&view=seo&kind=search-console");
 if(!a||a.status!=="connected")add("attention","GA4 unavailable","Check analytics access.",root+"&view=seo&kind=google-analytics");
 if(!meta||meta.some(v=>!v.connected))add("review","Review Meta reporting access","Facebook or Instagram reporting connection unavailable; inspect platform permissions.",root+"&view=social&kind=performance");
 if(staff.role==="owner"&&(!yt||yt.kind!=="ok"))add("review","Review YouTube reporting access","Owner analytics unavailable.",root+"&view=social&kind=youtube-analytics");
 }
 if(links&&!links.active)add("review","Prepare trackable campaign links","No active tracked links. Use tagged links for future campaigns; do not infer attribution from untracked traffic.",root+"&view=seo&kind=links");
 return {checkedAt:new Date(),period,live,owner:staff.role==="owner",activity,campaigns,seo:recent||null,publishing,links,meta,yt,google:g,analytics:a,bing:b,actions:actions.sort((x,y)=>Number(y.priority==="attention")-Number(x.priority==="attention"))};
}
