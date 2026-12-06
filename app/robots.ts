import type {MetadataRoute} from "next";
export default function robots():MetadataRoute.Robots{
 const publicBlog=process.env.VERCEL_ENV==="production"||!process.env.VERCEL_ENV;
 return publicBlog?{rules:{userAgent:"*",disallow:"/",allow:["/blog$","/blog/","/blog?","/solutions$","/solutions/","/solutions?","/sitemap.xml","/_next/static/"]},sitemap:"https://zipruscreative.co.uk/sitemap.xml"}:{rules:{userAgent:"*",disallow:"/"}};
}
