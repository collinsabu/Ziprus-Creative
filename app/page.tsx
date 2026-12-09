import {publicSearchMetadata} from "@/lib/commercial-search-config";
import {NewsletterSection} from "@/components/newsletter-section";
import Link from "next/link";
import { BrandImage } from "@/components/brand-image";
import { FeatureIcon } from "@/components/feature-icon";
export const metadata={...publicSearchMetadata("/"),title:{absolute:"Ziprus Creative | Printing, Design & Digital Solutions Cardiff"},description:"Printing, personalised gifts, branded merchandise, websites, software and digital marketing for Cardiff businesses and UK customers."};
const features = [["printer","High-Quality Printing"],["layers","Professional Design"],["code","Smart Technology"],["headset","Reliable Support"]] as const;
export default function Home() {
 return <div className="welcome"><section className="welcome-intro"><p className="welcome-kicker"><span/>Welcome to Ziprus Creative<span/></p><h1>Creative solutions for your brand,<br className="desktop-break"/> business and <em>every occasion.</em></h1><p>Printing, personalised products, branding, websites, software and digital marketing.</p></section>
 <section className="welcome-cards" aria-label="Explore Ziprus Creative">
 <article className="welcome-card shop-card"><div className="welcome-copy"><i/><h2>Shop<br/>Products</h2><p>Personalised printing, custom gifts, clothing, merchandise and more.</p><Link className="welcome-button pink" href="/shop">Explore the Shop <span aria-hidden="true">→</span></Link></div><BrandImage kind="shop" /></article>
 <article className="welcome-card solutions-card"><div className="welcome-copy"><i/><h2>Business<br/>Solutions</h2><p>Websites, software, CRM, ERP, AI automation and digital marketing.</p><Link className="welcome-button blue" href="/business-solutions">Explore Solutions <span aria-hidden="true">→</span></Link></div><BrandImage kind="solutions" /></article></section>
 <section className="welcome-features" aria-label="Our approach">{features.map(([icon,label])=><div key={icon}><FeatureIcon kind={icon}/><span>{label}</span></div>)}</section>
 <p className="welcome-tagline"><span/>Design <b/> Print <b/> Technology<span/></p><p className="development-note">Request an order or quotation online. Final details and availability are confirmed before acceptance.</p><NewsletterSection/></div>;
}
