"use client";
import {GoogleAnalytics} from "./google-analytics";
import {CampaignAttributionCapture} from "./campaign-attribution";
import {usePathname} from "next/navigation";
import type {ReactNode} from "react";
export function SiteFrame({header,footer,children}:{header:ReactNode;footer:ReactNode;children:ReactNode}){
 const path=usePathname();const admin=path==="/admin"||path.startsWith("/admin/");
 return <><GoogleAnalytics/><a href="#main" className="skip-link">Skip to content</a>{!admin&&<CampaignAttributionCapture/>}{!admin&&header}<main id="main" className={admin?"admin-site-main":"shell main"}>{children}</main>{!admin&&footer}</>;
}
