"use client";
import {usePathname} from "next/navigation";
import type {ReactNode} from "react";
export function SiteFrame({header,footer,children}:{header:ReactNode;footer:ReactNode;children:ReactNode}){
 const path=usePathname();const admin=path==="/admin"||path.startsWith("/admin/");
 return <><a href="#main" className="skip-link">Skip to content</a>{!admin&&header}<main id="main" className={admin?"admin-site-main":"shell main"}>{children}</main>{!admin&&footer}</>;
}
