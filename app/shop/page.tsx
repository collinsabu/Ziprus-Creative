import Link from "next/link";
import type { Metadata } from "next";
import { BrandImage } from "@/components/brand-image";
import { ShopVisual } from "@/components/shop-visual";
import { PackageCard } from "@/components/package-card";
import { getCategories,getPublishedPackages,getShop,defaultShop,printingSlugs,popularSlugs,giftSlugs,starterPackages,type Category } from "@/lib/shop-catalogue";
export const dynamic="force-dynamic";
export async function generateMetadata():Promise<Metadata>{
 const s=await getShop().catch(()=>defaultShop);
 return {title:s.seoTitle,description:s.seoDescription,openGraph:{title:s.seoTitle,description:s.seoDescription,...(s.heroImage?{images:[{url:s.heroImage,alt:s.heroAlt}]}:{})}};
}
function Cards({items}:{items:Category[]}){
 return <div className="shop-compact-grid">{items.map(c=><article className="shop-compact-card" key={c._id}><Link href={"/shop/"+c._id} tabIndex={-1} aria-hidden="true"><ShopVisual category={c}/></Link><div><h3><Link href={"/shop/"+c._id}>{c.name}</Link></h3><Link className="shop-pill" href={"/shop/"+c._id}>View Products <span aria-hidden="true">→</span></Link></div></article>)}</div>;
}
export default async function Shop(){
 const [settings,categories,offers]=await Promise.all([getShop(),getCategories(),getPublishedPackages(true)]);
 const group=(slugs:string[])=>slugs.flatMap(slug=>categories.filter(c=>c._id===slug));
 const printing=group(printingSlugs),popular=[...group(popularSlugs),...categories.filter(c=>![...printingSlugs,...popularSlugs,...giftSlugs].includes(c._id))],gifts=group(giftSlugs);
 const publishedIds=new Set(categories.map(c=>c._id));
 const featured=offers.slice(0,4);
 const previewPackages=starterPackages.filter(o=>publishedIds.has(o.category));
 const title=settings.title==="Print it. Personalise it. Make it yours."?defaultShop.title:settings.title;
 const subtitle=settings.subtitle==="Discover professional printing, personalised gifts and branded merchandise for every occasion."?defaultShop.subtitle:settings.subtitle;
 return <div className="shop-page approved-shop">
 <section className="shop-hero"><div className="shop-hero-copy"><p className="shop-kicker"><span/>Ziprus Creative Shop<span/></p><h1>{title==="Shop Products"?<>Shop <em>Products</em></>:title}</h1><p>{subtitle}</p><a className="welcome-button pink" href="#shop-printing">Explore Products <span aria-hidden="true">→</span></a></div><div className="shop-hero-art">{settings.heroImage?<img className="shop-hero-image" src={settings.heroImage} alt={settings.heroAlt} width={650} height={430}/>:<BrandImage kind="shop"/>}</div></section>
 {printing.length>0&&<section id="shop-printing" className="shop-section"><h2 className="shop-lined-heading">Start with Printing</h2><Cards items={printing}/></section>}
 {popular.length>0&&<section id="shop-categories" className="shop-section"><h2 className="shop-lined-heading">Popular Product Categories</h2><Cards items={popular}/></section>}
 <section className="shop-route-grid" aria-label="Ways to shop"><article><span className="shop-route-icon" aria-hidden="true"><svg viewBox="0 0 80 72" fill="none" strokeLinecap="round" strokeLinejoin="round" focusable="false"><g stroke="#09558f" strokeWidth="3.2"><path d="M8 15h11l9 29a6 6 0 0 0 6 4h24l9-24H23"/><circle cx="34" cy="59" r="4.2"/><circle cx="55" cy="59" r="4.2"/></g><g stroke="#e60073" strokeWidth="3.2"><path d="m58 13 3-10M67 17l9-7M70 25h8"/></g></svg></span><div><h2>Priced Products</h2><p>Shop selected products and packages with clear prices on their product pages.</p></div><a className="shop-pill" href="#shop-categories">Shop Now <span aria-hidden="true">→</span></a></article><article><span className="shop-route-icon" aria-hidden="true"><svg viewBox="0 0 80 72" fill="none" strokeLinecap="round" strokeLinejoin="round" focusable="false"><g stroke="#075a9b" strokeWidth="3.1"><path d="M40 6 69 23 40 40 11 23 40 6Z"/><path d="m11 37 29 17 29-17"/></g><path d="m11 51 29 17 29-17" stroke="#e60073" strokeWidth="3.1"/></svg></span><div><h2>Custom Packages</h2><p>Need something more tailored? Get a quote for custom packages.</p></div><Link className="shop-pill" href="/contact">Request a Quote <span aria-hidden="true">→</span></Link></article></section>
 <section id="featured-packages" className="shop-section"><div className="shop-section-heading"><h2 className="shop-lined-heading">Featured Packages</h2><Link className="shop-more" href="/shop/packages">View All Packages →</Link></div>{featured.length>0?<div className="shop-grid shop-featured-grid">{featured.map(o=><PackageCard key={o._id} offer={o} category={categories.find(c=>c._id===o.category)}/>)}</div>:<><p className="featured-preview-note">A preview of our planned packages. Pricing and availability will be confirmed before launch.</p><div className="shop-grid shop-featured-grid">{previewPackages.map(o=><PackageCard key={o._id} offer={o} category={categories.find(c=>c._id===o.category)} preview/>)}</div></>}</section>
 {gifts.length>0&&<section className="shop-section"><div className="shop-section-heading"><h2 className="shop-lined-heading">Gift Products &amp; Corporate Gifts</h2><Link className="shop-more" href="/shop/personalised-gifts">View all gift products →</Link></div><div className="shop-gift-grid">{gifts.map(c=><Link className="shop-gift-card" key={c._id} href={"/shop/"+c._id}><ShopVisual category={c}/><h3>{c.name}</h3></Link>)}</div></section>}
 <section className="shop-idea"><div><h2>Don’t see what you have in mind?</h2><p>Tell us your idea, product or requirements, and we'll get back to you with options and a quote.</p></div><Link className="shop-pill" href="/contact">Describe Your Idea <span aria-hidden="true">→</span></Link></section>
 <section className="shop-support"><div><h2 className="shop-lined-heading">Shop Support Services</h2><p>Extra support to get your products print-ready.</p></div><article><h3>Graphic Design Support</h3><p>Designs for print, products and branding.</p><Link className="shop-pill" href="/business-solutions">Get Support →</Link></article><article><h3>Artwork Help</h3><p>File checks, setup and print-ready guidance.</p><Link className="shop-pill" href="/contact">Get Help →</Link></article></section>
 <div className="shop-benefits"><span>Quality Materials</span><span>Professional Finish</span><span>Bulk Order Support</span><span>Friendly Service</span></div>
 </div>;
}
