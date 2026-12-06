import type {MetadataRoute} from "next";
import {publishedArticles} from "@/lib/blog-settings";
export const dynamic="force-dynamic";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 if(process.env.VERCEL_ENV&&process.env.VERCEL_ENV!=="production")return [];
 const rows=await publishedArticles();
 return [{url:"https://zipruscreative.co.uk/blog"},{url:"https://zipruscreative.co.uk/blog/articles"},...rows.filter(a=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a._id)).map(a=>({url:"https://zipruscreative.co.uk/blog/"+a._id,lastModified:a.updatedAt||a.publishedAt||undefined}))];
}
