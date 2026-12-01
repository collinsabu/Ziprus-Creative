import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories,getOffers,formatGBP } from "@/lib/shop-catalogue";
import { ShopVisual } from "@/components/shop-visual";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {slug}=await params;
 try{const c=(await getCategories()).find(row=>row._id===slug);return c?{title:{absolute:c.seoTitle},description:c.seoDescription,openGraph:{title:c.seoTitle,description:c.seoDescription,...(c.imageUrl?{images:[{url:c.imageUrl,alt:c.imageAlt||c.name}]}:{})}}:{title:"Category not found",robots:{index:false,follow:false}};}catch{return {title:"Shop category",robots:{index:false,follow:false}};}
}
export default async function CategoryPage({params}:Props){
 const {slug}=await params;
 const categories=await getCategories();
 const category=categories.find(c=>c._id===slug);
 if(!category)notFound();
 const offers=await getOffers(slug);
 return <div className="shop-page"><nav className="shop-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/shop">Shop</Link><span>/</span><span aria-current="page">{category.name}</span></nav>
 <section className="shop-category-hero"><div><p className="eyebrow">Shop by category</p><h1>{category.name}</h1><p>{category.summary}</p></div><ShopVisual category={category}/></section>
 <section className="shop-section"><div className="shop-section-heading"><div><h2>Products &amp; packages</h2><p>Explore our catalogue. Prices are in GBP where available.</p></div></div>
 {offers.length?<div className="shop-grid">{offers.map(o=><article key={o._id} className="shop-category-card">{o.imageUrl?<img className="shop-category-image" src={o.imageUrl} alt={o.imageAlt||o.name} loading="lazy" width={480} height={300}/>:<div className="shop-category-placeholder"><span>{o.kind==="package"?"Package":"Product"}</span></div>}<div className="shop-card-body"><p className="eyebrow">{o.kind==="package"?"Package":"Product"}</p><h3>{o.name}</h3><p>{o.description}</p><strong className="shop-price">{o.pricing==="quote"||o.pricePence==null?"Price on request":(o.pricing==="from"?"From ":"")+formatGBP(o.pricePence)}</strong>{o.kind==="package"?<Link className="package-view-button" href={"/shop/packages/"+o._id}>View Package →</Link>:<p className="shop-small">Ordering is not yet enabled.</p>}</div></article>)}</div>:<div className="shop-empty"><h3>Our catalogue is being prepared</h3><p>Planned products include {category.examples.join(", ")||category.name.toLowerCase()}. Contact us to discuss your requirements.</p><Link className="welcome-button blue" href="/contact">Get in touch <span aria-hidden="true">→</span></Link></div>}
 </section><Link className="back" href="/shop">← Explore all categories</Link></div>;
}
