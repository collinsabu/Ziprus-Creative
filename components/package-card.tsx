import Link from "next/link";
import { formatGBP,type Offer,type Category } from "@/lib/shop-catalogue";
import { ShopVisual } from "@/components/shop-visual";
export function PackageCard({offer:o,category,preview=false}:{offer:Offer;category?:Category;preview?:boolean}){
 const price=o.pricing==="quote"||o.pricePence==null?"Price on request":(o.pricing==="from"?"From ":"")+formatGBP(o.pricePence);
 return <article className="shop-category-card featured-package-card">{o.imageUrl?<img className="shop-category-image" src={o.imageUrl} alt={o.imageAlt||o.name} loading="lazy" width={480} height={300}/>:category?<ShopVisual category={category}/>:<div className="shop-category-placeholder">Package</div>}<div className="shop-card-body"><h3>{o.name}</h3><p>{o.description}</p>{preview?<p className="package-preview-label">Planned package · Not yet available</p>:<strong className="shop-price">{price}</strong>}{!preview&&<Link className="package-view-button" href={"/shop/packages/"+o._id}>View Package <span aria-hidden="true">→</span></Link>}</div></article>;
}
