import {publicSearchMetadata} from "@/lib/commercial-search-config";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedPackage,getCategories } from "@/lib/shop-catalogue";
import { OfferDetail } from "@/components/offer-detail";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{const {slug}=await params;const o=await getPublishedPackage(slug);if(!o)return {title:"Package not found",robots:{index:false,follow:false}};const title=o.seoTitle||o.name,description=o.seoDescription||o.description;return {...publicSearchMetadata("/shop/packages/"+o._id),title:o.seoTitle?{absolute:title}:title,description,openGraph:{title,description,...(o.imageUrl?{images:[{url:o.imageUrl,alt:o.imageAlt||o.name}]}:{})}};}
export default async function PackageDetail({params}:Props){const o=await getPublishedPackage((await params).slug);if(!o)notFound();const c=(await getCategories()).find(c=>c._id===o.category);if(!c)notFound();return <OfferDetail offer={o} category={c}/>;}
