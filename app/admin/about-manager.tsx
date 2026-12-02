import Link from "next/link";
import {redirect} from "next/navigation";
import {revalidatePath,updateTag} from "next/cache";
import {currentStaff} from "@/lib/cms-auth";
import {canManageFooter} from "./footer-manager";
import {aboutCollection,readAbout,aboutDefaults,type AboutContent} from "@/lib/about-settings";
import {mediaConfigured,mediaSlots,mediaUrl} from "@/lib/brand-media";
import {MediaManager} from "./media-manager";
const fields:{key:keyof AboutContent;label:string;limit:number;rows?:number}[]=[
 {key:"eyebrow",label:"Banner label",limit:60},{key:"heading",label:"Banner heading",limit:100},{key:"description",label:"Banner subtitle",limit:300,rows:2},
 {key:"profileHeading",label:"Company profile heading",limit:80},{key:"profile",label:"Company profile",limit:2400,rows:7},
 {key:"mission",label:"Our mission",limit:700,rows:4},{key:"vision",label:"Our vision",limit:700,rows:4},{key:"values",label:"Our values (one per line)",limit:600,rows:5},{key:"benefits",label:"Why choose us (one per line, up to six)",limit:600,rows:6},
 {key:"callHeading",label:"Contact invitation heading",limit:120},{key:"callDescription",label:"Contact invitation description",limit:400,rows:3},
 {key:"bannerAlt",label:"Banner image alternative text",limit:180},{key:"profileAlt",label:"Company artwork alternative text",limit:180},
 {key:"seoTitle",label:"SEO title",limit:120},{key:"seoDescription",label:"SEO description",limit:300,rows:3}];
const back=(q:string)=>redirect("/admin?section=about&"+q);
async function saveAbout(form:FormData){"use server";
 const user=await currentStaff();if(!canManageFooter(user))redirect("/admin?error=forbidden");
 const data={...aboutDefaults};
 for(const f of fields){const value=String(form.get(f.key)||"").trim();if(!value||value.length>f.limit)return back("error=about");data[f.key]=value;}
 for(const key of ["values","benefits"] as const){const lines=data[key].split("\n").map(v=>v.trim()).filter(Boolean);if(!lines.length||lines.length>(key==="benefits"?6:10)||lines.some(v=>v.length>100))return back("error=about");data[key]=lines.join("\n");}
 try{await (await aboutCollection()).updateOne({_id:"about"},{$set:{...data,updatedAt:new Date(),updatedBy:user!._id}},{upsert:true});}catch{return back("error=about-db");}
 updateTag("ziprus-about");revalidatePath("/about");back("notice=about-saved");
}
export async function AboutManager(){
 if(!canManageFooter(await currentStaff()))redirect("/admin?error=forbidden");
 let s:AboutContent;try{s=await readAbout();}catch{return <><h1>About Us Management</h1><p role="alert">Settings are temporarily unavailable.</p></>;}
 const keys=["aboutBanner","aboutStudio"] as const;
 return <><p className="eyebrow">Website &amp; Content</p><h1>About Us Management</h1><p>Manage the company profile, values, artwork and search appearance. Saved changes publish to the public About Us page.</p><Link className="back" href="/about">View About Us →</Link><h2>Page artwork</h2><MediaManager slots={keys.map(key=>({key,label:mediaSlots[key].label,description:mediaSlots[key].description,url:mediaUrl(key)}))} enabled={mediaConfigured()}/><form action={saveAbout} className="staff-form footer-manager-form"><section className="cms-media-card"><h2>Page content &amp; SEO</h2>{fields.map(f=><label key={f.key}>{f.label}{f.rows?<textarea name={f.key} rows={f.rows} required maxLength={f.limit} defaultValue={s[f.key]}/>:<input name={f.key} required maxLength={f.limit} defaultValue={s[f.key]}/>}</label>)}<button type="submit" className="action">Save &amp; publish About Us</button></section></form></>;
}
