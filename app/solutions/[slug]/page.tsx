import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {publicLanding,landingPath,LANDING_ORIGIN} from "@/lib/seo-landing-pages";
import {articleImage} from "@/lib/blog-settings";
import {SeoLanding} from "@/components/seo-landing";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{const p=await publicLanding((await params).slug);if(!p)return {title:"Solution not found",robots:{index:false,follow:false}};const canonical=LANDING_ORIGIN+landingPath(p._id),image=articleImage(p.imageUrl),index=process.env.VERCEL_ENV==="production"||!process.env.VERCEL_ENV;return {title:p.seoTitle,description:p.seoDescription,alternates:{canonical},robots:{index,follow:index},openGraph:{type:"website",url:canonical,title:p.title,description:p.seoDescription,...(image?{images:[{url:image,alt:p.imageAlt}]}:{})}};}
export default async function Page({params}:Props){const p=await publicLanding((await params).slug);if(!p)notFound();return <SeoLanding page={p}/>;}
