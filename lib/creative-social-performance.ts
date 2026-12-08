import "server-only";
import {communicationStaff,contentDrafts,type ContentDraft} from "@/lib/creative-communication";
import {facebookPublishingCredential} from "@/lib/creative-facebook";
import {instagramPublishingCredential} from "@/lib/creative-meta";
type Credential={id:string;token:string};
type Metric={label:string;value:number|null;asOf?:string};
type PostPerformance={id:string;title:string;publishedAt:Date|undefined;metrics:Metric[]};
export type SocialPerformanceResult={platform:"Facebook"|"Instagram";connected:boolean;metrics:Metric[];posts:PostPerformance[];confirmed:number|null;scheduled:number|null;needsReview:number|null;scope:string;checkedAt:Date};
const graph="https://graph.facebook.com/v27.0";
const numeric=(value:unknown):number|null=>typeof value==="number"&&Number.isFinite(value)&&value>=0?value:null;
async function get(path:string,token:string,params:Record<string,string>){
 const url=new URL(graph+"/"+path);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
 const r=await fetch(url,{headers:{Authorization:"Bearer "+token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6500)});
 if(!r.ok)return null;
 const d=await r.json();return d&&!d.error?d:null;
}
async function fbMetric(c:Credential,name:string,label:string):Promise<Metric>{
 try{const d=await get(c.id+"/insights",c.token,{metric:name,period:"week"});const row=d?.data?.find((v:{name?:string})=>v.name===name&&Array.isArray((v as {values?:unknown}).values));const vals=Array.isArray(row?.values)?row.values.filter((v:{value?:unknown;end_time?:unknown})=>numeric(v.value)!==null&&typeof v.end_time==="string"&&Number.isFinite(Date.parse(v.end_time))).sort((a:{end_time:string},b:{end_time:string})=>Date.parse(b.end_time)-Date.parse(a.end_time)):[];return {label,value:numeric(vals[0]?.value),asOf:vals[0]?.end_time};}catch{return {label,value:null};}
}
async function igMetric(c:Credential,name:string,label:string,since:number,until:number):Promise<Metric>{
 try{const d=await get(c.id+"/insights",c.token,{metric:name,period:"day",metric_type:"total_value",since:String(since),until:String(until)});const row=d?.data?.find((v:{name?:string})=>v.name===name);return {label,value:numeric(row?.total_value?.value)};}catch{return {label,value:null};}
}
async function postMetric(c:Credential,d:ContentDraft):Promise<PostPerformance>{
 const fb=d.channel==="facebook",labels=fb?["Reactions","Comments","Shares"]:["Likes","Comments","Saves","Shares","Views","Reach"];
 let metrics:Metric[]=labels.map(label=>({label,value:null}));
 if(d.providerPostId&&/^\d+(?:_\d+)?$/.test(d.providerPostId)){
  try{
   if(fb){const r=await get(d.providerPostId,c.token,{fields:"reactions.limit(0).summary(true),comments.limit(0).summary(true),shares"});metrics=[{label:"Reactions",value:numeric(r?.reactions?.summary?.total_count)},{label:"Comments",value:numeric(r?.comments?.summary?.total_count)},{label:"Shares",value:numeric(r?.shares?.count)}];}
   else{const r=await get(d.providerPostId+"/insights",c.token,{metric:"likes,comments,saved,shares,views,reach"});const names=["likes","comments","saved","shares","views","reach"];metrics=labels.map((label,i)=>{const row=r?.data?.find((v:{name?:string})=>v.name===names[i]);return {label,value:numeric(row?.values?.[0]?.value??row?.total_value?.value)};});}
  }catch{}
 }
 return {id:d._id,title:d.title,publishedAt:d.publishedAt,metrics};
}
async function one(channel:"facebook"|"instagram"):Promise<SocialPerformanceResult>{
 const fb=channel==="facebook",platform=fb?"Facebook":"Instagram",checkedAt=new Date();
 const until=Math.floor(Date.UTC(checkedAt.getUTCFullYear(),checkedAt.getUTCMonth(),checkedAt.getUTCDate())/1000),since=until-7*86400;
 const scope=fb?"Latest weekly reporting values returned by Meta; dates shown per metric.":"Seven completed UTC days: "+new Date(since*1000).toISOString().slice(0,10)+" to "+new Date((until-86400)*1000).toISOString().slice(0,10)+".";
 let confirmed:number|null=null,scheduled:number|null=null,needsReview:number|null=null,recent:ContentDraft[]=[];
 try{const col=await contentDrafts();[confirmed,scheduled,needsReview,recent]=await Promise.all([col.countDocuments({channel,status:"published-api"}),col.countDocuments({channel,status:"scheduled"}),col.countDocuments({channel,status:{$in:["publication-uncertain","publishing"]}}),col.find({channel,status:"published-api",providerPostId:{$exists:true}},{projection:{_id:1,title:1,channel:1,providerPostId:1,publishedAt:1}}).sort({publishedAt:-1}).limit(5).toArray()]);}catch{}
 let c:Credential|null=null;try{c=fb?await facebookPublishingCredential():await instagramPublishingCredential();}catch{}
 const labels=fb?["Media views","Unique media viewers","Page contact / CTA clicks"]:["Views","Accounts reached","Total interactions"];
 let metrics:Metric[]=labels.map(label=>({label,value:null})),posts:PostPerformance[]=recent.map(d=>({id:d._id,title:d.title,publishedAt:d.publishedAt,metrics:[]}));
 if(c){const credential=c;[metrics,posts]=await Promise.all([fb?Promise.all([fbMetric(credential,"page_media_view",labels[0]),fbMetric(credential,"page_total_media_view_unique",labels[1]),fbMetric(credential,"page_total_actions",labels[2])]):Promise.all([igMetric(credential,"views",labels[0],since,until),igMetric(credential,"reach",labels[1],since,until),igMetric(credential,"total_interactions",labels[2],since,until)]),Promise.all(recent.map(d=>postMetric(credential,d)))]);}
 return {platform,connected:!!c,metrics,posts,confirmed,scheduled,needsReview,scope,checkedAt};
}
export async function socialPerformance(){
 if(!await communicationStaff())throw Error("Forbidden");
 return Promise.all([one("facebook"),one("instagram")]);
}
