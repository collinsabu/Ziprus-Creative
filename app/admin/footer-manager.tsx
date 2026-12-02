import {redirect} from "next/navigation";
import {revalidatePath,updateTag} from "next/cache";
import {currentStaff,type Staff} from "@/lib/cms-auth";
import {footerCollection,readFooter,footerLinkOptions,socialOptions,safeSocial,validPhone,validEmail,type FooterSettings} from "@/lib/footer-settings";
import Link from "next/link";
import {FooterLogoManager} from "./footer-logo-manager";
import {BrandImage} from "@/components/brand-image";
import {mediaConfigured} from "@/lib/brand-media";
import {safeFooterLogo} from "@/lib/footer-settings";
export function canManageFooter(user:Staff|null){return !!user&&!user.mustChange&&(user.role==="owner"||user.role==="manager");}
async function saveFooter(form:FormData){
 "use server";
 const user=await currentStaff();if(!canManageFooter(user))redirect("/admin?error=forbidden");
 const str=(k:string)=>String(form.get(k)||"").trim();
 const phone=str("phone"),email=str("email"),location=str("location"),hours=str("hours"),description=str("description"),quickHeading=str("quickHeading"),contactHeading=str("contactHeading"),socialHeading=str("socialHeading");
 const tagline=str("tagline").split("|").map(s=>s.trim()).filter(Boolean);
 const links=footerLinkOptions.map((o,i)=>({href:o.href,label:str("label"+i),enabled:form.get("enabled"+i)==="on",order:Number(str("order"+i))})).filter(o=>o.enabled).sort((a,b)=>a.order-b.order).map(({href,label})=>({href,label}));
 const socials:Record<string,string>={};
 const back=(q:string)=>redirect("/admin?section=footer&"+q);
 for(const s of socialOptions){const raw=str(s.key),url=safeSocial(raw,s.host);if(raw&&(raw.length>500||!url))return back("error=footer");socials[s.key]=url;}
 if((phone&&!validPhone(phone))||(email&&!validEmail(email))||location.length>160||hours.length>160||description.length>300||[quickHeading,contactHeading,socialHeading].some(s=>!s||s.length>60)||links.some(l=>!l.label||l.label.length>60)||tagline.length>6||tagline.some(s=>s.length>45)||footerLinkOptions.some((_,i)=>!/^\d{1,2}$/.test(str("order"+i))))return back("error=footer");
 const data:FooterSettings={phone,email,location,hours,description,quickHeading,contactHeading,socialHeading,links,socials,tagline,copyright:form.get("copyright")==="on"};
 try{await (await footerCollection()).updateOne({_id:"footer"},{$set:{...data,updatedAt:new Date(),updatedBy:user!._id}},{upsert:true});}catch{return back("error=footer-db");}
 updateTag("ziprus-footer");revalidatePath("/","layout");back("notice=footer-saved");
}
export async function FooterManager(){
 if(!canManageFooter(await currentStaff()))redirect("/admin?error=forbidden");
 let s:FooterSettings;try{s=await readFooter();}catch{return <><h1>Footer Management</h1><p role="alert">Footer settings are temporarily unavailable. No changes have been made.</p></>;}
 return <><p className="eyebrow">Website &amp; Content</p><h1>Footer Management</h1><p>Manage the footer across the public website. Contact information is also shared with the Contact Us page. Changes become public when you save.</p><FooterLogoManager url={safeFooterLogo(s.logoUrl)} enabled={mediaConfigured()} fallback={<BrandImage kind="logo"/>}/><form action={saveFooter} className="staff-form footer-manager-form">
 <section className="cms-media-card"><h2>Brand &amp; tagline</h2><p>Use the Footer logo section above to change the footer image independently. The approved footer colours and layout stay unchanged.</p><label>Short business description (optional)<textarea name="description" rows={3} maxLength={300} defaultValue={s.description}/></label><label>Tagline (separate each phrase with |)<input name="tagline" defaultValue={s.tagline.join(" | ")} maxLength={280}/></label><label className="footer-check"><input type="checkbox" name="copyright" defaultChecked={s.copyright}/> Show copyright notice</label></section>
 <section className="cms-media-card"><h2>Contact information</h2><label>Section heading<input name="contactHeading" required maxLength={60} defaultValue={s.contactHeading}/></label><label>Public phone number<input name="phone" type="tel" maxLength={24} defaultValue={s.phone}/></label><label>Public email address<input type="email" name="email" maxLength={254} defaultValue={s.email}/></label><label>Location or public business address<input name="location" maxLength={160} defaultValue={s.location}/></label><label>Opening hours (optional)<input name="hours" maxLength={160} defaultValue={s.hours}/></label><p>Leave any unconfirmed field blank to hide it. Only enter contact information intended for the public.</p></section>
 <section className="cms-media-card"><h2>Quick links</h2><label>Section heading<input name="quickHeading" required maxLength={60} defaultValue={s.quickHeading}/></label><p>Choose the links to show, edit their labels and change their order. Lower numbers appear first.</p>{footerLinkOptions.map((o,i)=>{const index=s.links.findIndex(l=>l.href===o.href);return <div className="footer-link-editor" key={o.href}><label className="footer-check"><input type="checkbox" name={"enabled"+i} defaultChecked={index>=0}/> {o.href}</label><label>Label<input name={"label"+i} maxLength={60} defaultValue={index>=0?s.links[index].label:o.label}/></label><label>Order<input type="number" name={"order"+i} min={0} max={99} required defaultValue={index>=0?index+1:i+10}/></label></div>})}</section>
 <section className="cms-media-card"><h2>Social media</h2><label>Section heading<input name="socialHeading" required maxLength={60} defaultValue={s.socialHeading}/></label>{socialOptions.map(o=><label key={o.key}>{o.name} profile URL<input type="url" name={o.key} maxLength={500} placeholder={"https://www."+o.host+"/…"} defaultValue={s.socials[o.key]||""}/></label>)}<p>Only configured, valid profile links appear. Leave blank until your official account is ready.</p></section>
 <section className="cms-media-card"><h2>Customer care &amp; legal links</h2><p>Delivery Information, Returns &amp; Refunds, Privacy Policy, Terms &amp; Conditions and Cookie Preferences remain available in the footer. They cannot be removed here.</p></section>
 <div className="footer-save-actions"><button type="submit" className="action">Save &amp; publish footer</button><Link href="/" className="back">View website →</Link></div></form></>;
}
