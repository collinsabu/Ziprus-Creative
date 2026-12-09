import type {MetadataRoute} from "next";
import {commercialCategorySlugs,commercialProduction} from "@/lib/commercial-search-config";
export default function robots():MetadataRoute.Robots{
 const publicBlog=process.env.VERCEL_ENV==="production"||!process.env.VERCEL_ENV;
 return publicBlog?{rules:{userAgent:"*",disallow:"/",allow:["/blog$","/blog/","/blog?","/solutions$","/solutions/","/solutions?","/sitemap.xml","/_next/static/","/_next/image",...(commercialProduction()?commercialCategorySlugs.flatMap(slug=>["/shop/"+slug+"$","/shop/"+slug+"?"]):[])]},sitemap:"https://zipruscreative.co.uk/sitemap.xml"}:{rules:{userAgent:"*",disallow:"/"}};
}
