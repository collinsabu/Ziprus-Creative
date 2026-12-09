import type {MetadataRoute} from "next";
import {publicLandings,landingPath} from "@/lib/seo-landing-pages";
import {publishedArticles} from "@/lib/blog-settings";
import {indexableCommercialCategories} from "@/lib/commercial-search-readiness";
export const dynamic="force-dynamic";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 if(process.env.VERCEL_ENV&&process.env.VERCEL_ENV!=="production")return [];
 const [rows,landings,commercial]=await Promise.all([publishedArticles(),publicLandings(),indexableCommercialCategories().catch(()=>[])]);
 return [...commercial.map(c=>({url:"https://zipruscreative.co.uk/shop/"+c._id,lastModified:c.updatedAt})),...(landings.length?[{url:"https://zipruscreative.co.uk/solutions"},...landings.map(p=>({url:"https://zipruscreative.co.uk"+landingPath(p._id),lastModified:p.updatedAt}))]:[]),{url:"https://zipruscreative.co.uk/blog"},{url:"https://zipruscreative.co.uk/blog/articles"},...rows.filter(a=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a._id)).map(a=>({url:"https://zipruscreative.co.uk/blog/"+a._id,lastModified:a.updatedAt||a.publishedAt||undefined}))];
}
