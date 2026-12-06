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

/** Explicitly labelled internal test. No live subscriber token or tracking pixel. */
export function renderCampaignDeliveryTest(c:NewsletterCampaign){
 const issues=newsletterRenderCheck(c);
 if(issues.length)throw Error("Invalid campaign");
 const origin=marketingOrigin();
 if(origin!=="https://zipruscreative.co.uk")throw Error("Official domain required");
 const accent=c.theme==="business"?"#10264b":c.theme==="news"?"#087eae":"#0872d7";
 const logo=mediaUrl("logo");
 const logoOk=logo&&safeSocialArtwork(logo);
 const artwork=c.artworkUrl?'<img src="'+esc(c.artworkUrl)+'" alt="'+esc(c.artworkAlt)+'" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0">':"";
 const button=c.ctaPath&&c.ctaLabel?'<p style="margin:24px 0"><a href="'+esc(origin+c.ctaPath)+'" style="display:inline-block;background:'+accent+';color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px">'+esc(c.ctaLabel)+'</a></p>':"";
 const html='<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f1f5fa;font-family:Arial,sans-serif;color:#10264b"><div style="display:none;max-height:0;overflow:hidden">'+esc(c.preheader)+'</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:16px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff"><tr><td align="center" style="padding:14px;background:#eef4fb;font-weight:bold">INTERNAL CAMPAIGN TEST — NOT A MARKETING SEND</td></tr><tr><td align="center" style="padding:20px;border-bottom:1px solid #dce5f0">'+(logoOk?'<img width="200" style="max-width:100%;height:auto" src="'+esc(logo)+'" alt="Ziprus Creative">':'<strong>ZIPRUS CREATIVE</strong>')+'</td></tr><tr><td style="padding:20px">'+artwork+'<h1 style="font-size:26px">'+esc(c.headline)+'</h1><p style="line-height:1.6">'+esc(c.body).replace(/\r?\n/g,"<br>")+'</p>'+button+'</td></tr><tr><td align="center" style="background:#10264b;color:white;padding:20px;font-size:12px">Ziprus Creative · Cardiff, UK<br>Print | Design | Technology | Digital Solutions<br>Unsubscribe: test placeholder only</td></tr></table></td></tr></table></body></html>';
 const text="INTERNAL CAMPAIGN TEST — NOT A MARKETING SEND\n\n"+c.headline+"\n\n"+c.body+(c.ctaPath?"\n\n"+c.ctaLabel+": "+origin+c.ctaPath:"")+"\n\nZiprus Creative\nUnsubscribe: test placeholder only";
 return {html,text,subject:"[TEST] "+c.subject};
}

/** Live marketing version shares the reviewed test layout; token belongs to one eligible recipient. */
export function renderCampaignDelivery(c:NewsletterCampaign,token:string){
 if(!/^[a-f0-9]{48}\.[a-f0-9]{64}$/.test(token))throw Error("Invalid opt-out token");
 const rendered=renderCampaignDeliveryTest(c),origin=marketingOrigin();
 const url=origin+"/newsletter/unsubscribe#"+token;
 const html=rendered.html.replace('<tr><td align="center" style="padding:14px;background:#eef4fb;font-weight:bold">INTERNAL CAMPAIGN TEST — NOT A MARKETING SEND</td></tr>',"").replace("Unsubscribe: test placeholder only</td></tr></table></td></tr></table></body></html>",'You are receiving this because you opted in to Ziprus Creative marketing.<br><a href="'+esc(url)+'" style="color:white;text-decoration:underline">Unsubscribe from marketing</a> · <a href="'+origin+'/privacy-policy" style="color:white">Privacy policy</a></td></tr></table></td></tr></table></body></html>');
 const text=rendered.text.replace("INTERNAL CAMPAIGN TEST — NOT A MARKETING SEND\n\n","").replace(/Unsubscribe: test placeholder only$/,"You are receiving this because you opted in to Ziprus Creative marketing.\nUnsubscribe from marketing: "+url+"\nPrivacy policy: "+origin+"/privacy-policy");
 if(!html.includes(esc(url))||!text.endsWith(origin+"/privacy-policy"))throw Error("Unsubscribe rendering failed");
 return {html,text,subject:c.subject};
}
