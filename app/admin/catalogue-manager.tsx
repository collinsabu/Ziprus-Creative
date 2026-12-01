import { getCategories,getOffers,getShop,type Category,type Offer } from "@/lib/shop-catalogue";
import { saveCategory,saveOffer,saveShopSettings } from "./catalogue-actions";

function CategoryForm({item}:{item?:Category}){
 return <form className="staff-form" action={saveCategory}>
 <input type="hidden" name="mode" value={item?"edit":"new"}/>
 <label>URL slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} defaultValue={item?._id} readOnly={!!item}/></label>
 <label>Category name<input name="name" required maxLength={100} defaultValue={item?.name}/></label>
 <label>Short description<textarea name="summary" required maxLength={300} defaultValue={item?.summary}/></label>
 <label>Example products (one per line)<textarea name="examples" rows={4} defaultValue={item?.examples.join("\n")}/></label>
 <label>Cloudinary image URL<input type="url" name="imageUrl" defaultValue={item?.imageUrl}/></label>
 <label>Image alt text<input name="imageAlt" maxLength={180} defaultValue={item?.imageAlt}/></label>
 <label>SEO title<input name="seoTitle" required maxLength={100} defaultValue={item?.seoTitle}/></label>
 <label>SEO description<textarea name="seoDescription" required maxLength={300} defaultValue={item?.seoDescription}/></label>
 <label>Display order<input type="number" name="sort" min={0} max={10000} required defaultValue={item?.sort??100}/></label>
 <label className="catalogue-check"><input type="checkbox" name="published" defaultChecked={item?.published??false}/> Published</label>
 <button className="action" type="submit">Save category</button></form>;
}
function OfferForm({item,categories}:{item?:Offer;categories:Category[]}){
 return <form className="staff-form" action={saveOffer}>
 <input type="hidden" name="mode" value={item?"edit":"new"}/>
 <label>URL / reference slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} defaultValue={item?._id} readOnly={!!item}/></label>
 <label>Category<select name="category" defaultValue={item?.category??categories[0]?._id}>{categories.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select></label>
 <label>Name<input name="name" maxLength={100} required defaultValue={item?.name}/></label>
 <label>Description<textarea name="description" required maxLength={500} defaultValue={item?.description}/></label>
 <label>Offering type<select name="kind" defaultValue={item?.kind??"product"}><option value="product">Product</option><option value="package">Package</option></select></label>
 <label>Pricing<select name="pricing" defaultValue={item?.pricing??"quote"}><option value="quote">Price on request</option><option value="fixed">Fixed price</option><option value="from">Starting price</option></select></label>
 <label>Price (£, leave blank for quote)<input name="price" type="number" min="0.01" max="999999.99" step="0.01" defaultValue={item?.pricePence==null?"":(item.pricePence/100).toFixed(2)}/></label>
 <label>Cloudinary image URL<input name="imageUrl" type="url" defaultValue={item?.imageUrl}/></label>
 <label>Image alt text<input name="imageAlt" maxLength={180} defaultValue={item?.imageAlt}/></label>
 <label className="catalogue-check"><input name="published" type="checkbox" defaultChecked={item?.published??false}/> Published</label>
 <button type="submit" className="action">Save offering</button></form>;
}
export async function CatalogueManager(){
 const [shop,categories,offers]=await Promise.all([getShop(),getCategories(true),getOffers(undefined,true)]);
 return <><p className="eyebrow">Website &amp; catalogue</p><h1>Shop management</h1><p>Manage the shop landing page, categories and catalogue offerings. Public prices are shown only on category pages. New records are drafts by default.</p>
 <section className="cms-media-card catalogue-panel"><h2>Shop homepage &amp; SEO</h2><form action={saveShopSettings} className="staff-form">
 <label>Headline<input name="title" required maxLength={100} defaultValue={shop.title}/></label><label>Subtitle<textarea name="subtitle" required maxLength={300} defaultValue={shop.subtitle}/></label>
 <label>SEO title<input name="seoTitle" required maxLength={100} defaultValue={shop.seoTitle}/></label><label>SEO description<textarea name="seoDescription" required maxLength={300} defaultValue={shop.seoDescription}/></label>
 <label>Hero Cloudinary image URL<input name="heroImage" type="url" defaultValue={shop.heroImage}/></label><label>Hero image alt text<input name="heroAlt" maxLength={180} defaultValue={shop.heroAlt}/></label><button className="action" type="submit">Save shop settings</button></form></section>
 <section className="cms-media-card catalogue-panel"><h2>Categories ({categories.length})</h2><p>Copy public image URLs from your Ziprus Creative Cloudinary media library. Leave blank to use an illustration.</p><details><summary>Add category</summary><CategoryForm/></details>{categories.map(c=><details key={c._id}><summary>{c.name} · {c.published?"Published":"Draft"}</summary><CategoryForm item={c}/></details>)}</section>
 <section className="cms-media-card catalogue-panel"><h2>Products &amp; packages ({offers.length})</h2><p>Basic catalogue records only; variations, package components and ordering are planned separately.</p><details><summary>Add product or package</summary><OfferForm categories={categories}/></details>{offers.map(o=><details key={o._id}><summary>{o.name} · {o.published?"Published":"Draft"}</summary><OfferForm item={o} categories={categories}/></details>)}</section></>;
}
