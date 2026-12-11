import "server-only";
import {createHash,randomUUID} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {contentDrafts,communicationStaff,type ContentDraft} from "@/lib/creative-communication";
import {newsletterCampaigns,type NewsletterCampaign} from "@/lib/creative-newsletter";
import {seoResearch,type SeoResearch} from "@/lib/creative-seo";
import {type KnowledgeRecord,publishedKnowledge} from "@/lib/hannah-knowledge";
import {shiftDay} from "@/lib/creative-marketing-performance";
export const campaignChannels=["facebook","instagram","linkedin","pinterest","tiktok","youtube","google-business","newsletter","blog"] as const;
export type CampaignChannel=typeof campaignChannels[number];
export const campaignLabels:Record<CampaignChannel,string>={facebook:"Facebook",instagram:"Instagram",linkedin:"LinkedIn",pinterest:"Pinterest",tiktok:"TikTok",youtube:"YouTube", "google-business":"Google Business",newsletter:"Newsletter",blog:"Blog / SEO guide"};
export const audiences=["Small businesses & start-ups","Corporate teams","Sports clubs","Churches & charities","Schools & education","Event organisers","Personalised gift buyers"] as const;
export const goals=["Generate enquiries","Build brand awareness","Promote an offering","Educate customers"] as const;
export type CampaignItem={id:string;channel:CampaignChannel;date:string;title:string;copy:string;asset:string;handoffAt?:Date};
export type CampaignPlan={_id:string;name:string;audience:typeof audiences[number];goal:typeof goals[number];start:string;duration:7|30;source:KnowledgeRecord;fingerprint:string;items:CampaignItem[];status:"draft"|"approved"|"rejected";revision:number;createdAt:Date;updatedAt:Date;updatedBy:string;approvedAt?:Date;approvedBy?:string};
export const plans=async()=>(await getDatabase()).collection<CampaignPlan>("creative_hannah_campaign_plans");
export const sourceFingerprint=(k:KnowledgeRecord)=>createHash("sha256").update(JSON.stringify(k)).digest("hex");
export const handoffSupported=(c:CampaignChannel)=>["facebook","instagram","linkedin","google-business","newsletter","blog"].includes(c);
const angles=["Introduce the offering","Explain how to choose","Show a practical use case","Invite an enquiry"];
const short=(s:string,n:number)=>s.replace(/\s+/g," ").trim().slice(0,n);
export function buildCampaignItems(k:KnowledgeRecord,chosen:CampaignChannel[],start:string,duration:7|30):CampaignItem[]{
 const website="https://zipruscreative.co.uk"+k.path, weeks=duration===7?1:4;
 const items:CampaignItem[]=[];
 for(let w=0;w<weeks;w++)for(const [i,channel] of chosen.entries()){
  // Spread proposed content across the week. Email/blog once per plan for a manageable pilot.
  if(w>0&&(channel==="newsletter"||channel==="blog"))continue;
  const date=shiftDay(start,w*7+Math.floor(i*7/chosen.length)),name=short(k.name,90),desc=short(k.description,300),angle=angles[w];
  const title=short(channel==="newsletter"?"Explore "+name:channel==="blog"?"A practical guide to "+name:name+" — "+angle,channel==="pinterest"?100:120);
  const intro=w===0?"Explore "+name+" from Ziprus Creative.":w===1?"Considering "+name+"? Start with what you need.":w===2?"Planning a project involving "+name+"? Tell us about your requirements.":"Ready to discuss "+name+"? Get in touch with Ziprus Creative.";
  const cta="Explore the details and enquire: "+website;
  let copy=[intro,desc,cta].filter(Boolean).join("\n\n"),asset="Use approved product or service artwork; confirm factual details before publication.";
  if(channel==="instagram"){copy=[intro,desc,"Explore the offering via our website (use the profile link).","#ZiprusCreative"].filter(Boolean).join("\n\n");asset="Choose a relevant square or portrait image; review alt text.";}
  if(channel==="linkedin"){copy=[intro,desc,"Planning for your organisation? Discuss the scope with our team.",cta].filter(Boolean).join("\n\n");asset="Use a professional image relevant to the selected offering.";}
  if(channel==="pinterest"){copy=short([intro,desc,cta].filter(Boolean).join(" "),500);asset="Choose a vertical Pin, destination URL and existing board in the Pinterest composer.";}
  if(channel==="youtube"||channel==="tiktok"){copy="Video brief: "+angle+" for "+name+".\nOpening: introduce the offering.\nShow: use approved product or service examples.\nExplain: "+(desc||"confirm the relevant facts with the team")+".\nClose: invite viewers to explore the website.\n"+website;asset="Record an original short demonstration or tutorial; verify all visuals and claims.";}
  if(channel==="newsletter"){copy=[intro,desc,"If you are planning a project, tell us what you need and our team can discuss the available options.",cta].filter(Boolean).join("\n\n");asset="Choose a newsletter design; confirm recipients and consent separately.";}
  if(channel==="blog"){copy="Article brief: help readers understand "+name+".\nSections: what to consider; how to specify requirements; questions to ask before ordering; relevant Ziprus Creative offering.\nSource: "+website+"\nResearch and verify claims before writing or publishing. No search demand assumed.";asset="Prepare original useful article content and approved supporting image.";}
  items.push({id:randomUUID(),channel,date,title,copy,asset});
 }
 return items.sort((a,b)=>a.date.localeCompare(b.date));
}
export async function currentCampaignSource(plan:CampaignPlan){const k=(await publishedKnowledge()).records.find(v=>v.path===plan.source.path);return !!k&&sourceFingerprint(k)===plan.fingerprint;}
export async function campaignHandoff(plan:CampaignPlan,item:CampaignItem,staffId:string){
 // Caller must authenticate owner and exact approved revision. IDs prevent duplicate handoff;
 // no existing drafts are overwritten, no publication/dispatch/schedule fields are created.
 const now=new Date(),common={_id:item.id,createdAt:now,updatedAt:now,updatedBy:staffId,revision:1};
 if(item.channel==="newsletter"){
  const isShop=plan.source.path.startsWith("/shop"),row:NewsletterCampaign={...common,name:item.title,subject:item.title,preheader:"",headline:item.title,body:item.copy,theme:isShop?"products":"business",artworkUrl:"",artworkAlt:"",ctaLabel:isShop?"Explore shop products":"Explore business solutions",ctaPath:isShop?"/shop":"/business-solutions",selection:{groups:[],emails:[]},plannedDate:"",status:"draft"};
  await (await newsletterCampaigns()).updateOne({_id:item.id},{$setOnInsert:row},{upsert:true});
 }else if(item.channel==="blog"){
  const row:SeoResearch={...common,kind:"content",name:item.title,division:plan.source.path.startsWith("/shop")?"shop":"business",intent:"informational",target:plan.source.path,notes:item.copy+"\n\nProposed editorial date: "+item.date,status:"idea"};
  await (await seoResearch()).updateOne({_id:item.id},{$setOnInsert:row},{upsert:true});
 }else if(item.channel==="facebook"||item.channel==="instagram"||item.channel==="linkedin"||item.channel==="google-business"){
  const row:ContentDraft={...common,channel:item.channel,title:item.title,caption:item.copy,plannedDate:"",artworkUrl:"",artworkAlt:"",status:"draft",...(item.channel==="google-business"?{googleAction:"LEARN_MORE" as const,googleActionUrl:"https://zipruscreative.co.uk"+plan.source.path}:{})};
  await (await contentDrafts()).updateOne({_id:item.id},{$setOnInsert:row},{upsert:true});
 }else throw Error("manual-only");
}
export function handoffHref(item:CampaignItem){
 const root="/admin?section=communication";
 return item.channel==="newsletter"?root+"&view=campaigns&item="+item.id:item.channel==="blog"?root+"&view=seo&kind=content&item="+item.id:root+"&view=social&item="+item.id+"#sales-detail";
}
export async function campaignRecords(){if(!await communicationStaff())throw Error("Forbidden");return (await plans()).find({}).sort({updatedAt:-1}).limit(50).toArray();}
