import Link from "next/link";
import {getOffers,getCategories,type Offer,type Category} from "@/lib/shop-catalogue";
import { OfferConfigurator } from "@/components/offer-configurator";
export async function OfferDetail({offer:o,category:c}:{offer:Offer;category:Category}){
 const [offers,categories]=await Promise.all([getOffers(),getCategories()]);
 const published=new Set(categories.map(v=>v._id));
 const related=offers.filter(v=>v._id!==o._id&&published.has(v.category)).sort((a,b)=>Number(b.category===o.category)-Number(a.category===o.category)).slice(0,4);
 const images=[...(o.imageUrl?[{url:o.imageUrl,alt:o.imageAlt||o.name}]:[]),...(o.gallery||[])];
 const includes=o.includes?.length?o.includes:o._id==="20-branded-ceramic-mugs"?["20 branded ceramic mugs","Custom print","Design included"]:[];
 return <div className="shop-page offer-detail-page"><nav className="shop-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/shop">Shop</Link><span>/</span><Link href={o.kind==="package"?"/shop/packages":"/shop/"+c._id}>{o.kind==="package"?"Packages":c.name}</Link><span>/</span><span aria-current="page">{o.name}</span></nav><OfferConfigurator key={o._id} id={o._id} name={o.name} images={images} pricing={o.pricing} pricePence={o.pricePence} kind={o.kind} minimum={o.minQuantity||1} step={o.quantityStep||1} includes={includes} description={o.description} details={o.details||""} attributes={o.attributes||{}} flags={o.flags||[]} category={c.name} printTypes={o.printTypes||[]} colours={o.colours||[]}/>{related.length>0&&<section className="offer-related"><h2>You May Also Like</h2><div className="offer-related-grid">{related.map(v=><article key={v._id}>{v.imageUrl&&<img src={v.imageUrl} alt={v.imageAlt||v.name} width={150} height={120}/>}<div><h3>{v.name}</h3><Link href={"/shop/"+(v.kind==="package"?"packages":"products")+"/"+v._id}>View {v.kind==="package"?"Package":"Product"} →</Link></div></article>)}</div></section>}<Link className="back" href={"/shop/"+c._id}>← Continue shopping</Link></div>;
}
