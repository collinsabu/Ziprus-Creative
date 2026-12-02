import Link from "next/link";
import { BrandImage } from "@/components/brand-image";

const links=[["/","Home"],["/shop","Shop"],["/shop/packages","Packages"],["/business-solutions","Business Solutions"],["/contact","Contact"]];
const phone=process.env.ZIPRUS_CONTACT_PHONE?.trim()||"";
const email=process.env.ZIPRUS_CONTACT_EMAIL?.trim()||"";
const validPhone=/^\+?[0-9 ()-]{7,24}$/.test(phone);
const validEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const networks=[
 {name:"Facebook",url:process.env.ZIPRUS_FACEBOOK_URL,host:"facebook.com"},
 {name:"Instagram",url:process.env.ZIPRUS_INSTAGRAM_URL,host:"instagram.com"},
 {name:"LinkedIn",url:process.env.ZIPRUS_LINKEDIN_URL,host:"linkedin.com"}
];
function socialUrl(value:string|undefined,host:string){try{const u=new URL(value||"");return u.protocol==="https:"&&(u.hostname===host||u.hostname==="www."+host)&&!u.username&&!u.password&&!u.port&&u.pathname!=="/"?u.href:null;}catch{return null;}}
function SocialIcon({name}:{name:string}){
 return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">{name==="Facebook"?<path d="M14 22v-9h3l.5-4H14V6.5C14 5.5 14.4 5 16 5h2V1.5C17 1.2 16 1 14.5 1 11 1 9.5 3 9.5 6v3H6v4h3.5v9Z"/>:name==="Instagram"?<g fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.8" r=".8" fill="currentColor" stroke="none"/></g>:<><path d="M3 9h4v13H3zm7 0h4v2c1-1.5 2.3-2.3 4-2.3 3.3 0 4 2.5 4 5V22h-4v-7c0-1.6-.5-2.5-1.8-2.5-1.5 0-2.2 1-2.2 2.5v7h-4z"/><circle cx="5" cy="4.5" r="2.2"/></>}</svg>;
}
function ContactIcon({type}:{type:"phone"|"mail"|"pin"}){
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{type==="phone"?<path d="M5 3h4l2 5-3 2a13 13 0 0 0 6 6l2-3 5 2v4c0 2-2 3-4 2C9 19 5 15 3 7c-1-2 0-4 2-4Z"/>:type==="mail"?<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/></>:<><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/></>}</svg>;
}
export function SiteFooter(){
 const socials=networks.map(n=>({...n,href:socialUrl(n.url,n.host)}));
 return <footer className="footer creative-footer"><div className="shell creative-footer-grid">
 <div className="creative-footer-brand"><Link href="/" aria-label="Ziprus Creative home"><BrandImage kind="logo"/></Link></div>
 <div className="creative-footer-links"><h2>Quick Links</h2><nav aria-label="Footer navigation">{links.map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</nav></div>
 <div className="creative-footer-contact"><h2>Get in Touch</h2>{validPhone&&<a href={"tel:"+phone.replace(/[ ()-]/g,"")}><ContactIcon type="phone"/>{phone}</a>}{validEmail&&<a href={"mailto:"+email}><ContactIcon type="mail"/>{email}</a>}{!validPhone&&!validEmail&&<><span><ContactIcon type="pin"/>Cardiff, Wales · UK</span><Link href="/contact"><ContactIcon type="mail"/>Contact us</Link></>}</div>
 <div className="creative-footer-social"><h2>Follow Us</h2><div className="creative-footer-social-icons">{socials.map(n=>n.href?<a key={n.name} href={n.href} aria-label={n.name}><SocialIcon name={n.name}/></a>:<span key={n.name} aria-label={n.name+" link coming soon"} role="img"><SocialIcon name={n.name}/></span>)}</div>{socials.some(n=>!n.href)&&<span className="creative-footer-social-note">{socials.every(n=>!n.href)?"Social links coming soon":"More channels coming soon"}</span>}</div>
 <div className="creative-footer-tagline"><span>Design</span><i aria-hidden="true"/><span>Print</span><i aria-hidden="true"/><span>Technology</span><i aria-hidden="true"/><span>Digital Solutions</span></div>
 </div><div className="shell care-footer-links"><nav aria-label="Customer care and policies">{[["/delivery-information","Delivery Information"],["/returns-refunds","Returns & Refunds"],["/privacy-policy","Privacy Policy"],["/terms-and-conditions","Terms & Conditions"],["/cookie-preferences","Cookie Preferences"]].map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</nav></div></footer>;
}
