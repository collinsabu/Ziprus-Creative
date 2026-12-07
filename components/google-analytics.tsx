"use client";
import Link from "next/link";
import {useEffect,useLayoutEffect,useState} from "react";
import {usePathname} from "next/navigation";
import {readCookieChoices,saveCookieChoices,defaultChoices,hasAnalyticsChoice} from "@/lib/cookie-preferences";
import {publicAnalyticsPath,syncAnalytics} from "@/lib/google-analytics-client";
export function GoogleAnalytics(){
 const path=usePathname(),[show,setShow]=useState(false);
 useLayoutEffect(()=>{syncAnalytics(path);},[path]);
 useEffect(()=>{
  function update(){syncAnalytics(window.location.pathname);setShow(window.location.hostname==="zipruscreative.co.uk"&&publicAnalyticsPath(window.location.pathname)&&window.location.pathname!=="/cookie-preferences"&&!hasAnalyticsChoice());}
  update();window.addEventListener("zc-cookie-choices-changed",update);window.addEventListener("storage",update);window.addEventListener("focus",update);const id=window.setInterval(update,60000);return()=>{window.removeEventListener("zc-cookie-choices-changed",update);window.removeEventListener("storage",update);window.removeEventListener("focus",update);window.clearInterval(id);};
 },[path]);
 function choose(analytics:boolean){try{saveCookieChoices({...readCookieChoices()||defaultChoices,analytics});setShow(false);}catch{/* No analytics when storage is blocked. */}}
 if(!show||!publicAnalyticsPath(path)||path==="/cookie-preferences")return null;
 return <section className="zc-consent-banner" aria-label="Optional analytics cookies"><div><strong>Your privacy choices</strong><p>With your permission, Google Analytics helps us understand website visits and enquiries. Optional analytics are off until you agree. <Link href="/cookie-preferences">Cookie preferences</Link></p></div><div className="zc-consent-actions"><button type="button" onClick={()=>choose(false)}>Reject analytics</button><button type="button" onClick={()=>choose(true)}>Allow analytics</button></div></section>;
}
