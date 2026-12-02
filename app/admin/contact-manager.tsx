import Link from "next/link";
import {redirect} from "next/navigation";
import {revalidatePath,updateTag} from "next/cache";
import {currentStaff} from "@/lib/cms-auth";
import {canManageFooter} from "./footer-manager";
import {contactCollection,readContact,contactDefaults,type ContactContent} from "@/lib/contact-settings";
import {footerCollection,readFooter,defaultFooter,validPhone,validEmail} from "@/lib/footer-settings";
import {mediaSlots,mediaConfigured,mediaUrl} from "@/lib/brand-media";
import {MediaManager} from "./media-manager";
const limits:Record<keyof ContactContent,number>={eyebrow:60,heading:100,description:300,detailsHeading:80,formHeading:80,imageAlt:180,seoTitle:100,seoDescription:300};
const labels:Record<keyof ContactContent,string>={eyebrow:"Banner label",heading:"Banner heading",description:"Banner description",detailsHeading:"Contact details heading",formHeading:"Message form heading",imageAlt:"Banner image alternative text",seoTitle:"SEO page title",seoDescription:"SEO description"};
const back=(query:string)=>redirect("/admin?section=contact&"+query);
async function saveContent(form:FormData){"use server";
 const user=await currentStaff();if(!canManageFooter(user))redirect("/admin?error=forbidden");
 const data={...contactDefaults};for(const key of Object.keys(limits) as (keyof ContactContent)[]){const v=String(form.get(key)||"").trim();if(!v||v.length>limits[key])return back("error=contact");data[key]=v;}
 try{await (await contactCollection()).updateOne({_id:"contact"},{$set:{...data,updatedAt:new Date(),updatedBy:user!._id}},{upsert:true});}catch{return back("error=contact-db");}
 updateTag("ziprus-contact");revalidatePath("/contact");back("notice=contact-saved");
}
async function saveDetails(form:FormData){"use server";
 const user=await currentStaff();if(!canManageFooter(user))redirect("/admin?error=forbidden");
 const get=(k:string)=>String(form.get(k)||"").trim();
 const phone=get("phone"),email=get("email"),location=get("location"),hours=get("hours");
 if((phone&&!validPhone(phone))||(email&&!validEmail(email))||location.length>160||hours.length>160)return back("error=contact");
 const {phone:_phone,email:_email,location:_location,hours:_hours,...defaults}=defaultFooter();
 try{await (await footerCollection()).updateOne({_id:"footer"},{$setOnInsert:defaults,$set:{phone,email,location,hours,updatedAt:new Date(),updatedBy:user!._id}},{upsert:true});}catch{return back("error=contact-db");}
 updateTag("ziprus-footer");revalidatePath("/","layout");back("notice=contact-saved");
}
export async function ContactManager(){
 if(!canManageFooter(await currentStaff()))redirect("/admin?error=forbidden");
 let content,details;try{[content,details]=await Promise.all([readContact(),readFooter()]);}catch{return <><h1>Contact Page Management</h1><p role="alert">Settings are temporarily unavailable.</p></>;}
 return <><p className="eyebrow">Website &amp; Content</p><h1>Contact Page Management</h1><p>Manage the approved Contact Us page. Changes publish immediately when saved.</p><Link className="back" href="/contact">View Contact Us →</Link><h2>Banner artwork</h2><MediaManager slots={[{key:"contact",label:mediaSlots.contact.label,description:mediaSlots.contact.description,url:mediaUrl("contact")}]} enabled={mediaConfigured()}/>
 <form action={saveContent} className="staff-form footer-manager-form"><section className="cms-media-card"><h2>Page content &amp; SEO</h2>{(Object.keys(limits) as (keyof ContactContent)[]).map(k=><label key={k}>{labels[k]}{k==="description"||k==="seoDescription"?<textarea name={k} required rows={3} maxLength={limits[k]} defaultValue={content[k]}/>:<input name={k} required maxLength={limits[k]} defaultValue={content[k]}/>}</label>)}<button type="submit" className="action">Save &amp; publish page content</button></section></form>
 <form action={saveDetails} className="staff-form footer-manager-form"><section className="cms-media-card"><h2>Shared contact details</h2><p>These settings also update the public footer. Leave unconfirmed information blank.</p><label>Public phone<input name="phone" type="tel" maxLength={24} defaultValue={details.phone}/></label><label>Public email<input name="email" type="email" maxLength={254} defaultValue={details.email}/></label><label>Business location<input name="location" maxLength={160} defaultValue={details.location}/></label><label>Business hours<input name="hours" maxLength={160} defaultValue={details.hours}/></label><button type="submit" className="action">Save &amp; publish contact details</button></section></form><section className="cms-media-card"><h2>Customer messages</h2><p>Contact messages are stored in the existing enquiries inbox.</p><Link href="/admin?section=ideas">Open Ideas &amp; Quotations →</Link></section></>;
}
