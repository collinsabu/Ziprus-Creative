import "server-only";
import {type NewsletterCampaign,newsletterDestinations,newsletterThemes} from "@/lib/creative-newsletter";
import {safeSocialArtwork} from "@/lib/creative-communication";
import {mediaUrl} from "@/lib/brand-media";
import {marketingOrigin} from "@/lib/creative-marketing";
const htmlEntities:Record<string,string>={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>htmlEntities[c]||c);
export function newsletterRenderCheck(c:NewsletterCampaign){
 const issues:string[]=[];
 if(!c.name.trim()||!c.subject.trim()||!c.headline.trim()||!c.body.trim())issues.push("Required content missing");
 if(c.subject.length>150||/[\r\n]/.test(c.subject))issues.push("Invalid subject");
 if(!newsletterThemes.includes(c.theme))issues.push("Invalid theme");
 if(!safeSocialArtwork(c.artworkUrl)||c.artworkUrl&&!c.artworkAlt.trim())issues.push("Invalid artwork or missing alternative text");
 if(c.ctaPath&&!newsletterDestinations.some(d=>d.path===c.ctaPath)||!!c.ctaPath!==!!c.ctaLabel)issues.push("Invalid call-to-action");
 return issues;
}
// Inert render for internal review. No real recipient, token, remote requests or active links.
export function renderNewsletterTest(c:NewsletterCampaign){
 const issues=newsletterRenderCheck(c);if(issues.length)throw Error("Invalid campaign");
 const accent=c.theme==="business"?"#10264b":c.theme==="news"?"#087eae":"#0872d7";
 const origin=marketingOrigin(),logo=mediaUrl("logo");
 const body=esc(c.body).replace(/\r?\n/g,"<br>");
 const cta=c.ctaLabel?'<p style="margin:24px 0"><span style="background:'+accent+';color:white;padding:12px 20px;border-radius:6px;display:inline-block">'+esc(c.ctaLabel)+'</span></p><small>Destination: '+esc(origin+c.ctaPath)+'</small>':"";
 const html='<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>Internal newsletter rendering test</title></head><body style="margin:0;background:#f1f5fa;font-family:Arial,sans-serif;color:#10264b"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:16px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:white"><tr><td align="center" style="padding:20px;border-bottom:1px solid #dce5f0;font-weight:bold">ZIPRUS CREATIVE'+(logo?'<br><small>Approved logo available; images suppressed in test</small>':"")+'</td></tr><tr><td style="padding:20px">'+(c.artworkUrl?'<div style="background:#edf3fa;padding:24px;text-align:center">Image placeholder: '+esc(c.artworkAlt)+'</div>':"")+'<h1 style="font-size:26px">'+esc(c.headline)+'</h1><p style="line-height:1.6">'+body+'</p>'+cta+'</td></tr><tr><td align="center" style="background:#10264b;color:white;padding:20px;font-size:12px">Ziprus Creative · Cardiff, UK<br>Print | Design | Technology | Digital Solutions<br>Unsubscribe (test placeholder) · Privacy policy (test placeholder)</td></tr></table></td></tr></table></body></html>';
 const text=c.headline+"\n\n"+c.body+(c.ctaLabel?"\n\n"+c.ctaLabel+": "+origin+c.ctaPath:"")+"\n\nZiprus Creative\nUnsubscribe: TEST PLACEHOLDER";
 return {html,text,subject:c.subject,preheader:c.preheader};
}
