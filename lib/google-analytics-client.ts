"use client";
import {readCookieChoices} from "@/lib/cookie-preferences";
export const GA_MEASUREMENT_ID="G-CCMZWJQCV1";
type AnalyticsWindow=Window&{dataLayer?:unknown[];gtag?:(...args:unknown[])=>void;[key:string]:unknown};
const disableKey="ga-disable-"+GA_MEASUREMENT_ID;
const win=()=>window as unknown as AnalyticsWindow;
const consentDenied={analytics_storage:"denied",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"};
const consentGranted={...consentDenied,analytics_storage:"granted"};
let configured=false,lastPage="",lastLocation="";
export function publicAnalyticsPath(path:string){
 if(path==="/"||["/about","/contact","/faqs","/basket","/privacy-policy","/cookie-preferences","/delivery-information","/returns-refunds","/terms-and-conditions"].includes(path))return true;
 if(/^\/shop\/(?:order-confirmation|checkout)(?:\/|$)/.test(path))return false;
 return /^\/(?:shop|blog|solutions|business-solutions)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,2}$/.test(path)&&path.length<=200;
}
function enabled(path:string){return window.location.hostname==="zipruscreative.co.uk"&&publicAnalyticsPath(path)&&readCookieChoices()?.analytics===true;}
function clearCookies(){try{for(const part of document.cookie.split(";")){const name=part.split("=")[0].trim();if(!/^_ga(?:_[A-Z0-9]+)?$/.test(name))continue;for(const domain of ["","; Domain=zipruscreative.co.uk","; Domain=.zipruscreative.co.uk"])document.cookie=name+"=; Max-Age=0; Path=/"+domain+"; SameSite=Lax; Secure";}}catch{}}
function safeReferrer(){try{const u=new URL(document.referrer);return u.protocol==="https:"||u.protocol==="http:"?u.origin+"/":"";}catch{return "";}}
export function syncAnalytics(path:string){
 if(typeof window==="undefined")return;
 const w=win(),allowed=enabled(path);
 w[disableKey]=!allowed;
 if(!allowed){if(configured)w.gtag?.("consent","update",consentDenied);lastPage="";lastLocation="";if(!readCookieChoices()?.analytics)clearCookies();return;}
 const location=window.location.origin+path;
 // No query strings, form content, customer IDs or private account/admin paths in manual events.
 const params={page_location:location,page_referrer:lastLocation||safeReferrer(),page_title:document.title.slice(0,200)};
 if(!configured){
  w.dataLayer=w.dataLayer||[];
  w.gtag=w.gtag||function(){w.dataLayer!.push(arguments);};
  w.gtag("consent","default",consentDenied);
  w.gtag("consent","update",consentGranted);
  w.gtag("js",new Date());
  w.gtag("config",GA_MEASUREMENT_ID,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,...params});
  const tag=document.createElement("script");tag.id="zc-ga4-tag";tag.async=true;tag.src="https://www.googletagmanager.com/gtag/js?id="+GA_MEASUREMENT_ID;
  tag.addEventListener("error",()=>{tag.remove();configured=false;lastPage="";lastLocation="";},{once:true});document.head.appendChild(tag);configured=true;
 }else w.gtag?.("consent","update",consentGranted);
 if(lastPage!==path){w.gtag?.("set",params);w.gtag?.("event","page_view",{...params,send_to:GA_MEASUREMENT_ID});lastPage=path;lastLocation=location;}
}
export function trackLead(type:"contact"|"consultation"|"product_enquiry"|"order_request"){
 try{if(!configured||!enabled(window.location.pathname))return;
 const path=window.location.pathname;
 win().gtag?.("event",type==="order_request"?"order_request":"generate_lead",{lead_type:type,page_location:window.location.origin+path,send_to:GA_MEASUREMENT_ID});
 }catch{/* Analytics must never affect a customer submission. */}
}
