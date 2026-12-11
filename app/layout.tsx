import {AdminToastProvider} from "./admin/admin-toasts";
import type { Metadata } from "next";
import { BrandImage } from "@/components/brand-image";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import {SiteFrame} from "@/components/site-frame";
import "./globals.css";
export const metadata: Metadata = { title: {default:"Ziprus Creative | Print, Design & Digital",template:"%s | Ziprus Creative"}, description:"Personalised products and professional creative services in Cardiff, UK.",robots:{index:false,follow:false},verification:{other:{"p:domain_verify":"139da3855a3cf9f14a347663afdf7881"}}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>) {
 return <html lang="en-GB"><body><AdminToastProvider><SiteFrame header={<SiteHeader logo={<BrandImage kind="logo" header/>}/>} footer={<SiteFooter/>}>{children}</SiteFrame></AdminToastProvider></body></html>;
}
