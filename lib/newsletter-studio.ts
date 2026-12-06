import "server-only";
import {newsletterThemes,newsletterDestinations,type NewsletterDesignContent,type RecipientSelection} from "@/lib/creative-newsletter";
import {safeSocialArtwork} from "@/lib/creative-communication";
import {parseCampaignAudience,type CampaignAudience} from "@/lib/marketing-contact-types";
import {eligibleAudienceEmails,audienceContactFilter,marketingContacts} from "@/lib/marketing-contacts";
import {subscribers} from "@/lib/blog-settings";
import {eligibleNewsletterFilter} from "@/lib/newsletter-consent";
const value=(f:FormData,k:string)=>String(f.get(k)||"").trim();
export function studioContent(f:FormData):NewsletterDesignContent|null{
 const subject=value(f,"subject"),preheader=value(f,"preheader"),theme=value(f,"theme") as NewsletterDesignContent["theme"],headline=value(f,"headline"),body=value(f,"body"),artworkUrl=value(f,"artworkUrl"),artworkAlt=value(f,"artworkAlt"),ctaLabel=value(f,"ctaLabel"),ctaPath=value(f,"ctaPath");
 if(!subject||subject.length>150||/[\r\n]/.test(subject)||preheader.length>180||!newsletterThemes.includes(theme)||!headline||headline.length>160||!body||body.length>10000||!safeSocialArtwork(artworkUrl)||artworkAlt.length>180||(artworkUrl&&!artworkAlt)||ctaLabel.length>60||!((!ctaLabel&&!ctaPath)||(!!ctaLabel&&newsletterDestinations.some(d=>d.path===ctaPath))))return null;
 return {subject,preheader,theme,headline,body,artworkUrl,artworkAlt,ctaLabel,ctaPath};
}
export function parseSelection(f:FormData):RecipientSelection|null{
 const raw=f.getAll("groups"),groups=raw.map(parseCampaignAudience),emails=[...new Set(f.getAll("contacts").map(v=>String(v).trim().toLowerCase()))].sort();
 if(raw.length>210||groups.some(g=>!g)||emails.length>1000||emails.some(e=>e.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e)||/[\x00-\x1f\x7f]/.test(e)))return null;
 return {groups:[...new Set(groups as CampaignAudience[])].sort(),emails};
}
export async function resolveSelection(s:RecipientSelection,limit=1001){
 if(s.groups.includes("all"))return eligibleAudienceEmails("all",limit);
 const result=new Set<string>();
 // Stop as soon as cap is exceeded, never silently truncate an approved audience.
 for(const group of s.groups){for(const email of await eligibleAudienceEmails(group,limit)){result.add(email);if(result.size>=limit)return [...result].sort();}}
 if(s.emails.length){const rows=await (await subscribers()).find({...eligibleNewsletterFilter(),_id:{$in:s.emails}},{projection:{_id:1}}).toArray();for(const row of rows)result.add(row._id);}
 return [...result].sort();
}
export async function selectionIncludes(s:RecipientSelection,email:string){
 if(s.groups.includes("all")||s.emails.includes(email))return true;
 const groups=s.groups.filter((g):g is Exclude<CampaignAudience,"all">=>g!=="all");
 return groups.length>0&&!!await (await marketingContacts()).findOne({_id:email,$or:groups.map(audienceContactFilter)},{projection:{_id:1}});
}
// Convert UK wall time to UTC. Reject nonexistent spring-forward and ambiguous autumn times.
export function ukScheduleTime(raw:string){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw))return null;
 const nominal=new Date(raw+":00Z");if(!Number.isFinite(nominal.getTime()))return null;
 const formatter=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 const matches=[0,-60].map(offset=>new Date(nominal.getTime()+offset*60000)).filter(d=>{const p=Object.fromEntries(formatter.formatToParts(d).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute===raw;});
 return matches.length===1?matches[0].toISOString().slice(0,16):null;
}
