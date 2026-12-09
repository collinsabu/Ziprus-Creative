import Link from "next/link";
import {commercialCategoryAllowed,commercialOrigin} from "@/lib/commercial-search-config";
import {indexableCommercialCategories} from "@/lib/commercial-search-readiness";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories,getOffers,formatGBP } from "@/lib/shop-catalogue";
import { categoryFamilies,familyFor,inferType } from "@/lib/category-layout";
import { ShopVisual } from "@/components/shop-visual";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {slug}=await params;
 try{const c=(await getCategories()).find(row=>row._id===slug);const index=!!c&&commercialCategoryAllowed(slug)&&(await indexableCommercialCategories()).some(row=>row._id===slug);return c?{title:{absolute:c.seoTitle},description:c.seoDescription,robots:{index,follow:index},alternates:{canonical:commercialOrigin+"/shop/"+slug},openGraph:{title:c.seoTitle,description:c.seoDescription,...(c.bannerImage||c.imageUrl?{images:[{url:c.bannerImage||c.imageUrl,alt:c.bannerAlt||c.imageAlt||c.name}]}:{})}}:{title:"Category not found",robots:{index:false,follow:false}};}catch{return {title:"Shop category",robots:{index:false,follow:false}};}
}
export default async function CategoryPage({params,searchParams}:Props){
 const [{slug},query,categories]=await Promise.all([params,searchParams,getCategories()]);
 const category=categories.find(c=>c._id===slug);
 if(!category)notFound();
 const family=familyFor(slug),isRoot=family?.id===slug;
 const ids=new Set([slug,...(isRoot&&family?family.children.filter(id=>categories.some(c=>c._id===id)):[])]);
 const all=(await getOffers()).filter(o=>ids.has(o.category));
 const read=(key:string)=>typeof query[key]==="string"?String(query[key]).slice(0,120):"";
 const q=read("q"),type=read("type"),sort=read("sort")||"popular",price=read("price");
 const facets=family?.facets||["Material","Size","Colour"],flags=family?.flags||["Design included","Bulk order"];
 const types=[...new Set([...((family?.tabs)||[]),...all.map(inferType).filter(Boolean)])];
 const options=(key:string)=>[...new Set(all.map(o=>o.attributes?.[key]).filter((s):s is string=>!!s))].sort();
 const filtered=all.filter(o=>{
  if(type&&inferType(o)!==type)return false;
  if(q&&![o.name,o.description,inferType(o),...Object.values(o.attributes||{})].join(" ").toLowerCase().includes(q.toLowerCase()))return false;
  if(price==="quote"&&o.pricing!=="quote")return false;
  if(price&&price!=="quote"){const [min,max]=price.split("-").map(Number);if(o.pricePence==null||o.pricePence<min||o.pricePence>=max)return false;}
  if(facets.some((key,i)=>read("f"+i)&&o.attributes?.[key]!==read("f"+i)))return false;
  if(flags.some((key,i)=>read("flag"+i)==="1"&&!o.flags?.includes(key)))return false;
  return true;
 });
 if(sort==="price-asc"||sort==="price-desc")filtered.sort((a,b)=>a.pricePence==null?(b.pricePence==null?0:1):b.pricePence==null?-1:sort==="price-asc"?a.pricePence-b.pricePence:b.pricePence-a.pricePence);
 else if(sort==="name")filtered.sort((a,b)=>a.name.localeCompare(b.name));
 else filtered.sort((a,b)=>Number(!!b.featured)-Number(!!a.featured)||(a.featuredSort??100)-(b.featuredSort??100)||a.name.localeCompare(b.name));
 const base="/shop/"+slug;
 const tabUrl=(value:string)=>value?base+"?type="+encodeURIComponent(value):base;
 const name=isRoot&&family?family.label:category.name;
 return <div className="category-store">
 <nav className="category-family-nav" aria-label="Shop departments"><Link className="category-nav-home" href="/shop">Shop Products <span aria-hidden="true">⌄</span></Link>{categoryFamilies.filter(f=>categories.some(c=>c._id===f.id)).map(f=><Link key={f.id} href={"/shop/"+f.id} aria-current={family?.id===f.id?"page":undefined}>{f.label}</Link>)}</nav>
 <nav className="shop-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/shop">Shop</Link><span>/</span>{family&&!isRoot&&categories.some(c=>c._id===family.id)&&<><Link href={"/shop/"+family.id}>{family.label}</Link><span>/</span></>}<span aria-current="page">{name}</span></nav>
 <section className="category-store-hero"><div className="category-store-copy"><h1>{name}</h1><p>{category.summary}</p></div><div className="category-store-art">{category.bannerImage?<img src={category.bannerImage} alt={category.bannerAlt||name} width={800} height={250}/>:<ShopVisual category={category}/>}</div></section>
 <nav className="category-tabs" aria-label="Product types"><Link href={tabUrl("")} aria-current={!type?"page":undefined}>All {name==="Personalised Gifts"?"Gifts":name==="Clothing & Sportswear"?"Clothing":name==="Corporate Merchandise"?"Merchandise":name==="Event Packages"?"Packages":name}</Link>{types.map(t=><Link key={t} href={tabUrl(t)} aria-current={type===t?"page":undefined}>{t}</Link>)}</nav>
 <form action={base} method="get" className="category-browser">
 <aside className="category-filters"><details className="category-filter-details" open><summary>Filter Products</summary><div className="category-filter-fields">
 <label>Product Type<select name="type" defaultValue={type}><option value="">All types</option>{types.map(v=><option key={v}>{v}</option>)}</select></label>
 {facets.map((key,i)=><label key={key}>{key}<select name={"f"+i} defaultValue={read("f"+i)}><option value="">Any {key.toLowerCase()}</option>{options(key).map(v=><option key={v}>{v}</option>)}</select></label>)}
 <label>Price Range<select name="price" defaultValue={price}><option value="">All prices</option><option value="0-2500">Under £25</option><option value="2500-10000">£25–£99.99</option><option value="10000-50000">£100–£499.99</option><option value="50000-100000000">£500 and above</option><option value="quote">Price on request</option></select></label>
 {flags.map((key,i)=><label className="category-filter-check" key={key}><input name={"flag"+i} type="checkbox" value="1" defaultChecked={read("flag"+i)==="1"}/>{key}</label>)}
 <button className="shop-pill" type="submit">Apply Filters</button><Link className="category-clear" href={base}>Clear All</Link></div></details></aside>
 <div className="category-results"><div className="category-toolbar"><label className="category-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg><input name="q" aria-label={"Search "+name} placeholder={"Search "+name.toLowerCase()+"..."} defaultValue={q}/></label><label className="category-sort">Sort by: <select name="sort" defaultValue={sort}><option value="popular">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="name">Name: A–Z</option></select></label><button type="submit" className="shop-pill">Go</button></div>
 <p className="category-result-count">{filtered.length} {filtered.length===1?"result":"results"}</p>
 {filtered.length?<div className="category-product-grid">{filtered.map(o=><article className="shop-category-card category-product-card" key={o._id}>{o.imageUrl?<img className="shop-category-image" src={o.imageUrl} alt={o.imageAlt||o.name} loading="lazy" width={480} height={360}/>:<ShopVisual category={categories.find(c=>c._id===o.category)||category}/>}<div className="shop-card-body"><h2>{o.name}</h2><p>{o.description}</p><strong className="shop-price">{o.pricing==="quote"||o.pricePence==null?"Price on request":(o.pricing==="from"?"From ":"")+formatGBP(o.pricePence)}</strong><Link className="category-product-action" href={o.kind==="package"?"/shop/packages/"+o._id:"/shop/products/"+o._id}>{o.kind==="package"?"View Package":"View Product"} <span aria-hidden="true">→</span></Link></div></article>)}</div>:<div className="shop-empty"><h2>{all.length?"No matching products":"Our catalogue is being prepared"}</h2><p>{all.length?"Try changing your filters or search.":"Planned products include "+(category.examples.join(", ")||name.toLowerCase())+"."}</p><Link className="shop-pill" href={all.length?base:"/shop/submit-idea?source="+encodeURIComponent(slug)}>{all.length?"Clear filters":"Get in touch"}</Link></div>}</div></form>
 <section className="category-idea"><svg viewBox="0 0 60 65" fill="none" stroke="#df006e" strokeWidth="2.7" strokeLinecap="round" aria-hidden="true"><path d="M20 38c-15-15-4-29 10-29s25 14 10 29l-3 9H23l-3-9ZM24 53h12M27 59h6M30 1v3M5 22h6M49 22h6M10 6l5 5M50 6l-5 5"/></svg><div><h2>Don’t see what you like? Tell us about it</h2><p>Describe your idea and product, and we'll get back to you.</p></div><Link className="shop-pill" href={"/shop/submit-idea?source="+encodeURIComponent(slug)}>Send Request →</Link></section>
 </div>;
}
