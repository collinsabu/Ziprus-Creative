import type { Metadata } from "next";
import { BrandImage } from "@/components/brand-image";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";
export const metadata: Metadata = { title: {default:"Ziprus Creative | Print, Design & Digital",template:"%s | Ziprus Creative"}, description:"Personalised products and professional creative services in Cardiff, UK.",robots:{index:false,follow:false}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>) {
 return <html lang="en-GB"><body><a href="#main" className="skip-link">Skip to content</a><SiteHeader logo={<BrandImage kind="logo" header/>}/><main id="main" className="shell main">{children}</main><SiteFooter/></body></html>;
}
