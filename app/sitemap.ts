import type {MetadataRoute} from "next";
import {publicLandings,landingPath} from "@/lib/seo-landing-pages";
import {publishedArticles} from "@/lib/blog-settings";
import {commercialSearchEntries} from "@/lib/commercial-search-readiness";
import {commercialProduction,commercialOrigin,publicCommercialPaths} from "@/lib/commercial-search-config";
export const dynamic="force-dynamic";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 if(!commercialProduction())return [];
 const [rows,landings,commercial]=await Promise.all([publishedArticles(),publicLandings(),commercialSearchEntries()]);
 const entries:MetadataRoute.Sitemap=[...publicCommercialPaths.map(path=>({url:commercialOrigin+path})),...commercial.map(c=>({url:commercialOrigin+c.path,lastModified:c.lastModified})),...(landings.length?[{url:commercialOrigin+"/solutions"},...landings.map(p=>({url:commercialOrigin+landingPath(p._id),lastModified:p.updatedAt}))]:[]),{url:commercialOrigin+"/blog"},{url:commercialOrigin+"/blog/articles"},...rows.filter(a=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a._id)).map(a=>({url:commercialOrigin+"/blog/"+a._id,lastModified:a.updatedAt||a.publishedAt||undefined}))];
 return [...new Map(entries.map(e=>[e.url,e])).values()];
}
