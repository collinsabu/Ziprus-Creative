import type {MetadataRoute} from "next";
import {commercialProduction,publicCommercialPaths,commercialOrigin} from "@/lib/commercial-search-config";
import {indexNowPath} from "@/lib/indexnow-config";
export default function robots():MetadataRoute.Robots{
 if(!commercialProduction())return {rules:{userAgent:"*",disallow:"/"}};
 const exact=publicCommercialPaths.flatMap(path=>path==="/"?["/$","/?"]:[path+"$",path+"?"]);
 return {rules:{userAgent:"*",disallow:["/","/shop/submit-idea","/shop/order","/shop/checkout","/shop/basket","/business-solutions/enquire"],allow:[...exact,"/shop/","/business-solutions/","/blog$","/blog/","/blog?","/solutions$","/solutions/","/solutions?","/sitemap.xml",indexNowPath,"/_next/static/","/_next/image"]},sitemap:commercialOrigin+"/sitemap.xml"};
}
