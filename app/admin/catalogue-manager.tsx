import { getCategories,getAdminOffers,getShop,type Category,type Offer } from "@/lib/shop-catalogue";
import { attributeNames,flagNames,inferType,categoryFamilies } from "@/lib/category-layout";
import { saveCategory,saveOffer,saveShopSettings } from "./catalogue-actions";
import { CatalogueImageField } from "./catalogue-image-field";

function CategoryForm({item}:{item?:Category}){
 return <form className="staff-form" action={saveCategory}>
 <input type="hidden" name="mode" value={item?"edit":"new"}/>
 <label>URL slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} defaultValue={item?._id} readOnly={!!item}/></label>
 <label>Category name<input name="name" required maxLength={100} defaultValue={item?.name}/></label>
 <label>Short description<textarea name="summary" required maxLength={300} defaultValue={item?.summary}/></label>
 <label>Example products (one per line)<textarea name="examples" rows={4} defaultValue={item?.examples.join("\n")}/></label>
 <CatalogueImageField initial={item?.imageUrl}/>
 <label>Image alt text<input name="imageAlt" maxLength={180} defaultValue={item?.imageAlt}/></label>
 <CatalogueImageField name="bannerImage" initial={item?.bannerImage} label="Category page banner artwork URL"/>
 <label>Banner image alt text<input name="bannerAlt" maxLength={180} defaultValue={item?.bannerAlt}/></label>
 <label>SEO title<input name="seoTitle" required maxLength={100} defaultValue={item?.seoTitle}/></label>
 <label>SEO description<textarea name="seoDescription" required maxLength={300} defaultValue={item?.seoDescription}/></label>
 <label>Display order<input type="number" name="sort" min={0} max={10000} required defaultValue={item?.sort??100}/></label>
 <label className="catalogue-check"><input type="checkbox" name="published" defaultChecked={item?.published??false}/> Published</label>
 <button className="action" type="submit">Save category</button></form>;
}
function OfferForm({item,categories,packageMode=false}:{item?:Offer;categories:Category[];packageMode?:boolean}){
 return <form className="staff-form" action={saveOffer}>
 <input type="hidden" name="mode" value={item?"edit":"new"}/>
 <label>URL / reference slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} defaultValue={item?._id} readOnly={!!item}/></label>
 <label>Category<select name="category" defaultValue={item?.category??categories[0]?._id}>{categories.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select></label>
 <label>Name<input name="name" maxLength={100} required defaultValue={item?.name}/></label>
 <label>Description<textarea name="description" required maxLength={500} defaultValue={item?.description}/></label>
 <label>Product type / category tab<input name="productType" maxLength={80} list="catalogue-product-types" defaultValue={item?inferType(item):""}/></label>
 <details><summary>Product filter attributes</summary><p>Enter the actual product specifications. Blank values are not offered as filters.</p>{attributeNames.map((key,i)=><label key={key}>{key}<input name={"attribute"+i} maxLength={120} defaultValue={item?.attributes?.[key]}/></label>)}{flagNames.map((key,i)=><label className="catalogue-check" key={key}><input name={"flag"+i} type="checkbox" defaultChecked={item?.flags?.includes(key)??false}/>{key}</label>)}</details>
 <label>Offering type<select name="kind" defaultValue={item?.kind??(packageMode?"package":"product")}><option value="product">Product</option><option value="package">Package</option></select></label>
 <label>Pricing<select name="pricing" defaultValue={item?.pricing??"quote"}><option value="quote">Price on request</option><option value="fixed">Fixed price</option><option value="from">Starting price</option></select></label>
 <label>Price (£, leave blank for quote)<input name="price" type="number" min="0.01" max="999999.99" step="0.01" defaultValue={item?.pricePence==null?"":(item.pricePence/100).toFixed(2)}/></label>
 <CatalogueImageField key={item?._id} initial={item?.imageUrl} offerId={item?.kind==="package"?item._id:undefined}/>
 <label>Image alt text<input name="imageAlt" maxLength={180} defaultValue={item?.imageAlt}/></label>
 <details><summary>Product / package detail page</summary><label>Full description<textarea name="details" maxLength={3000} rows={5} defaultValue={item?.details}/></label><label>Package contents or highlights (one per line)<textarea name="includes" rows={4} defaultValue={item?.includes?.join("\n")}/></label><label>Minimum order quantity (packages or units)<input type="number" name="minQuantity" min={1} max={10000} required defaultValue={item?.minQuantity??1}/></label><label>Quantity increment<input type="number" name="quantityStep" min={1} max={10000} required defaultValue={item?.quantityStep??1}/></label><label>Print types (one per line)<textarea name="printTypes" rows={3} defaultValue={item?.printTypes?.join("\n")}/></label><label>Available colours (one per line: White | #ffffff)<textarea name="colours" rows={4} defaultValue={item?.colours?.map(v=>v.name+" | "+v.hex).join("\n")}/></label>{[1,2,3,4].map(i=><div key={i}><CatalogueImageField name={"gallery"+i} initial={item?.gallery?.[i-1]?.url} label={"Additional gallery image "+i}/><label>Gallery image alt text<input name={"galleryAlt"+i} maxLength={180} defaultValue={item?.gallery?.[i-1]?.alt}/></label></div>)}</details>
 {(packageMode||item?.kind==="package")&&<details><summary>Package options & FAQs</summary><p>Options describe possible customisations for a quotation. They do not change the standard basket price.</p><label>Package options (one per line)<textarea name="packageOptions" rows={5} defaultValue={item?.packageOptions?.join("\n")}/></label><label>FAQs (one per line: Question | Answer)<textarea name="packageFaqs" rows={6} defaultValue={item?.packageFaqs?.map(v=>v.question+" | "+v.answer).join("\n")}/></label></details>}
 <label>SEO title<input name="seoTitle" maxLength={150} defaultValue={item?.seoTitle??""} placeholder="Defaults to offering name"/></label>
 <label>SEO description<textarea name="seoDescription" maxLength={300} defaultValue={item?.seoDescription??""} placeholder="Defaults to description"/></label>
 <label className="catalogue-check"><input name="featured" type="checkbox" defaultChecked={item?.featured??packageMode}/> Feature this package on the shop homepage</label>
 <label>Featured display order<input name="featuredSort" type="number" min={0} max={10000} defaultValue={item?.featuredSort??100}/></label>
 <label className="catalogue-check"><input name="published" type="checkbox" defaultChecked={item?.published??false}/> Published</label>
 <button type="submit" className="action">Save offering</button></form>;
}
export async function CatalogueManager(){
 const [shop,categories,offers]=await Promise.all([getShop(),getCategories(true),getAdminOffers()]);
 return <><datalist id="catalogue-product-types">{[...new Set(categoryFamilies.flatMap(f=>f.tabs))].map(v=><option key={v} value={v}/>)}</datalist><p className="eyebrow">Website &amp; catalogue</p><h1>Shop management</h1><p>Manage the shop landing page, categories and catalogue offerings. Featured packages can display confirmed prices on the shop homepage. New records are drafts by default.</p>
 <section className="cms-media-card catalogue-panel"><h2>Shop homepage &amp; SEO</h2><form action={saveShopSettings} className="staff-form">
 <label>Headline<input name="title" required maxLength={100} defaultValue={shop.title}/></label><label>Subtitle<textarea name="subtitle" required maxLength={300} defaultValue={shop.subtitle}/></label>
 <label>SEO title<input name="seoTitle" required maxLength={100} defaultValue={shop.seoTitle}/></label><label>SEO description<textarea name="seoDescription" required maxLength={300} defaultValue={shop.seoDescription}/></label>
 <CatalogueImageField name="heroImage" initial={shop.heroImage} label="Shop banner image URL"/><label>Hero image alt text<input name="heroAlt" maxLength={180} defaultValue={shop.heroAlt}/></label><button className="action" type="submit">Save shop settings</button></form></section>
 <section className="cms-media-card catalogue-panel"><h2>Categories ({categories.length})</h2><p>Upload each image directly here, or paste its public Cloudinary URL. Enter descriptive alt text and save the category. Leave blank to use an illustration.</p><details><summary>Add category</summary><CategoryForm/></details>{categories.map(c=><details key={c._id}><summary>{c.name} · {c.published?"Published":"Draft"}</summary><CategoryForm item={c}/></details>)}</section>
 <section id="featured-packages" className="cms-media-card catalogue-panel"><h2>Featured Packages</h2><p>The four original packages are editable. For an existing saved package, use Upload & save package image to update the image immediately. Use Save offering for price, text and publication changes. New packages remain drafts until published. Only published featured packages in published categories appear on the homepage.</p><details><summary>Add package</summary><OfferForm categories={categories} packageMode/></details>{offers.filter(o=>o.kind==="package").sort((a,b)=>(a.featuredSort??100)-(b.featuredSort??100)).map(o=><details key={o._id}><summary>{o.name} · {o.published?"Published":"Draft"}{o.featured?" · Featured":""}</summary><OfferForm item={o} categories={categories} packageMode/></details>)}</section>
 <section className="cms-media-card catalogue-panel"><h2>Products ({offers.filter(o=>o.kind==="product").length})</h2><details><summary>Add product</summary><OfferForm categories={categories}/></details>{offers.filter(o=>o.kind==="product").map(o=><details key={o._id}><summary>{o.name} · {o.published?"Published":"Draft"}</summary><OfferForm item={o} categories={categories}/></details>)}</section></>;
}
