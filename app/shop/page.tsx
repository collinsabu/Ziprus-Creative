import Link from "next/link";
import type { Metadata } from "next";
import { BrandImage } from "@/components/brand-image";
import { ShopVisual } from "@/components/shop-visual";
import { getCategories,getOffers,getShop,defaultShop } from "@/lib/shop-catalogue";
export const dynamic="force-dynamic";
export async function generateMetadata():Promise<Metadata>{
 const s=await getShop().catch(()=>defaultShop);
 return {title:s.seoTitle,description:s.seoDescription,openGraph:{title:s.seoTitle,description:s.seoDescription,...(s.heroImage?{images:[{url:s.heroImage,alt:s.heroAlt}]}:{})}};
}
export default async function Shop(){
 const [settings,categories]=await Promise.all([getShop(),getCategories()]);
 const printing=categories.find(c=>c._id==="printing");
 const offers=printing?await getOffers("printing"):[];
 const featured=offers.filter(o=>o.kind==="package").slice(0,3);
 return <div className="shop-page">
 <nav className="shop-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Shop Products</span></nav>
 <section className="shop-hero"><div className="shop-hero-copy"><p className="eyebrow">Shop Products</p><h1>{settings.title}</h1><p>{settings.subtitle}</p><a className="welcome-button pink" href="#shop-categories">Explore products <span aria-hidden="true">→</span></a></div>{settings.heroImage?<img className="shop-hero-image" src={settings.heroImage} alt={settings.heroAlt} width={650} height={430}/>:<BrandImage kind="shop"/>}</section>
 {printing&&<section className="shop-section"><div className="shop-section-heading"><div><p className="eyebrow">Print for every occasion</p><h2>Printing &amp; print packages</h2><p>Discover our printing options and find the right fit for your project.</p></div><Link className="back" href="/shop/printing">View printing products →</Link></div>
 <div className="shop-grid">{featured.length?featured.map(o=><article className="shop-category-card" key={o._id}>{o.imageUrl?<img className="shop-category-image" src={o.imageUrl} alt={o.imageAlt||o.name} width={480} height={300} loading="lazy"/>:<ShopVisual category={printing}/>}<div className="shop-card-body"><h3>{o.name}</h3><p>{o.description}</p><Link className="shop-card-link" href="/shop/printing">View products <span aria-hidden="true">→</span></Link></div></article>):printing.examples.slice(0,3).map(name=><article className="shop-category-card" key={name}><ShopVisual category={printing}/><div className="shop-card-body"><h3>{name}</h3><p>Explore our planned print options.</p><Link className="shop-card-link" href="/shop/printing">View products <span aria-hidden="true">→</span></Link></div></article>)}</div></section>}
 <section id="shop-categories" className="shop-section"><div className="shop-section-heading"><div><h2>Shop by category</h2><p>Personalised products for your business, gifts and special occasions.</p></div></div>
 {categories.length?<div className="shop-grid">{categories.map(c=><article className="shop-category-card" key={c._id}><ShopVisual category={c}/><div className="shop-card-body"><h3>{c.name}</h3><p>{c.summary}</p><ul className="shop-examples">{c.examples.slice(0,4).map((e,i)=><li key={i}>{e}</li>)}</ul><Link className="shop-card-link" href={"/shop/"+c._id}>View products <span aria-hidden="true">→</span></Link></div></article>)}</div>:<div className="shop-empty"><p>Our categories are being prepared.</p></div>}</section>
 <section className="shop-callout"><div><h2>Have something else in mind?</h2><p>Tell us about your idea, product or project.</p></div><Link className="welcome-button blue" href="/contact">Tell us about it <span aria-hidden="true">→</span></Link></section>
 <section className="shop-callout"><div><h2>Looking for business solutions?</h2><p>Explore design, websites, software and digital services.</p></div><Link className="welcome-button blue" href="/business-solutions">Explore solutions <span aria-hidden="true">→</span></Link></section>
 </div>;
}
