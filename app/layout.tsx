import type { Metadata } from "next";
import { BrandImage } from "@/components/brand-image";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";
export const metadata: Metadata = { title: {default:"Ziprus Creative | Print, Design & Digital",template:"%s | Ziprus Creative"}, description:"Personalised products and professional creative services in Cardiff, UK.",robots:{index:false,follow:false}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>) {
 return <html lang="en-GB"><body><a href="#main" className="skip-link">Skip to content</a><SiteHeader logo={<BrandImage kind="logo"/>}/><main id="main" className="shell main">{children}</main><footer className="footer"><div className="shell"><div><strong>Ziprus Creative</strong><br/>Cardiff, Wales · United Kingdom</div><span>Print · Design · Technology · Digital Solutions</span></div></footer></body></html>;
}
