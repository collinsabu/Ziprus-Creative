import Link from "next/link";
import type { Offer,Category } from "@/lib/shop-catalogue";
import { OfferConfigurator } from "@/components/offer-configurator";
export function OfferDetail({offer:o,category:c}:{offer:Offer;category:Category}){
 const images=[...(o.imageUrl?[{url:o.imageUrl,alt:o.imageAlt||o.name}]:[]),...(o.gallery||[])];
 const includes=o.includes?.length?o.includes:o._id==="20-branded-ceramic-mugs"?["20 branded ceramic mugs","Custom print","Design included"]:[];
 return <div className="shop-page offer-detail-page"><nav className="shop-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/shop">Shop</Link><span>/</span><Link href={o.kind==="package"?"/shop/packages":"/shop/"+c._id}>{o.kind==="package"?"Packages":c.name}</Link><span>/</span><span aria-current="page">{o.name}</span></nav><OfferConfigurator key={o._id} id={o._id} name={o.name} images={images} pricing={o.pricing} pricePence={o.pricePence} kind={o.kind} minimum={o.minQuantity||1} step={o.quantityStep||1} includes={includes} description={o.description} details={o.details||""} attributes={o.attributes||{}} flags={o.flags||[]} category={c.name}/><Link className="back" href={"/shop/"+c._id}>← Continue shopping</Link></div>;
}
