import Link from "next/link";
import {Fragment} from "react";
import {getFooter,validPhone,validEmail,telFor,socialOptions,safeSocial,safeFooterLogo} from "@/lib/footer-settings";
import {FooterLogo} from "@/components/footer-logo";
import { BrandImage } from "@/components/brand-image";

function SocialIcon({name}:{name:string}){
 return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">{name==="Facebook"?<path d="M14 22v-9h3l.5-4H14V6.5C14 5.5 14.4 5 16 5h2V1.5C17 1.2 16 1 14.5 1 11 1 9.5 3 9.5 6v3H6v4h3.5v9Z"/>:name==="Instagram"?<g fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.8" r=".8" fill="currentColor" stroke="none"/></g>:<><path d="M3 9h4v13H3zm7 0h4v2c1-1.5 2.3-2.3 4-2.3 3.3 0 4 2.5 4 5V22h-4v-7c0-1.6-.5-2.5-1.8-2.5-1.5 0-2.2 1-2.2 2.5v7h-4z"/><circle cx="5" cy="4.5" r="2.2"/></>}</svg>;
}
function ContactIcon({type}:{type:"phone"|"mail"|"pin"}){
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{type==="phone"?<path d="M5 3h4l2 5-3 2a13 13 0 0 0 6 6l2-3 5 2v4c0 2-2 3-4 2C9 19 5 15 3 7c-1-2 0-4 2-4Z"/>:type==="mail"?<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/></>:<><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/></>}</svg>;
}
export async function SiteFooter(){
 const s=await getFooter();
 const socials=socialOptions.map(n=>({...n,href:safeSocial(s.socials[n.key]||"",n.host)})).filter(n=>n.href);
 return <footer className="footer creative-footer"><div className="shell creative-footer-grid">
 <div className="creative-footer-brand"><Link href="/" aria-label="Ziprus Creative home"><FooterLogo url={safeFooterLogo(s.logoUrl)} fallback={<BrandImage kind="logo"/>}/></Link>{s.description&&<p className="creative-footer-description">{s.description}</p>}</div>
 <div className="creative-footer-links"><h2>{s.quickHeading}</h2><nav aria-label="Footer navigation">{s.links.map(({href,label})=><Link key={href} href={href}>{label}</Link>)}{!s.links.some(l=>l.href==="/solutions")&&<Link href="/solutions">Specialist Solutions</Link>}</nav></div>
 <div className="creative-footer-contact"><h2>{s.contactHeading}</h2>{validPhone(s.phone)&&<a href={"tel:"+telFor(s.phone)}><ContactIcon type="phone"/>{s.phone}</a>}{validEmail(s.email)&&<a href={"mailto:"+s.email}><ContactIcon type="mail"/>{s.email}</a>}{s.location&&<span><ContactIcon type="pin"/>{s.location}</span>}{s.hours&&<span>{s.hours}</span>}<Link href="/contact">Contact us →</Link></div>
 <div className="creative-footer-social"><h2>{s.socialHeading}</h2><div className="creative-footer-social-icons">{socials.map(n=><a key={n.name} href={n.href} aria-label={n.name}><SocialIcon name={n.name}/></a>)}</div>{!socials.length&&<span className="creative-footer-social-note">Social links coming soon</span>}</div>
 <div className="creative-footer-tagline">{s.tagline.map((v,i)=><Fragment key={i}>{i>0&&<i aria-hidden="true"/>}<span>{v}</span></Fragment>)}</div>
 </div><div className="shell care-footer-links"><nav aria-label="Customer care and policies">{[["/account","My Account"],["/faqs","FAQs"],["/blog","Blog & Resources"],["/delivery-information","Delivery Information"],["/returns-refunds","Returns & Refunds"],["/privacy-policy","Privacy Policy"],["/terms-and-conditions","Terms & Conditions"],["/cookie-preferences","Cookie Preferences"]].map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</nav></div>{s.copyright&&<p className="creative-footer-copyright">© {new Date().getFullYear()} Ziprus Creative. All rights reserved.</p>}</footer>;
}
