import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
export const metadata: Metadata = {
 title: { default: "Ziprus Creative | Print, Design & Digital", template: "%s | Ziprus Creative" },
 description: "Personalised products and professional creative services in Cardiff, UK.",
 robots: { index: false, follow: false },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
 return <html lang="en-GB"><body><header className="header"><div className="shell nav"><Link className="brand" href="/">ziprus<span>creative.</span><small>PRINT · DESIGN · DIGITAL</small></Link><nav aria-label="Main navigation"><Link href="/shop">Shop Products</Link><Link href="/business-solutions">Business Solutions</Link></nav></div></header><main id="main" className="shell main">{children}</main><footer className="footer"><div className="shell">Ziprus Creative · Cardiff, UK <span>Print. Design. Digital.</span></div></footer></body></html>;
}
