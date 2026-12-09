import {publicSearchMetadata} from "@/lib/commercial-search-config";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories,offersCollection } from "@/lib/shop-catalogue";
import { OfferDetail } from "@/components/offer-detail";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>};
async function product(slug:string){const o=await (await offersCollection()).findOne({_id:slug,kind:"product",published:true});if(!o)return null;const c=(await getCategories()).find(c=>c._id===o.category);return c?{o,c}:null;}
export async function generateMetadata({params}:Props):Promise<Metadata>{const result=await product((await params).slug);if(!result)return {title:"Product not found",robots:{index:false,follow:false}};const {o}=result;return {...publicSearchMetadata("/shop/products/"+o._id),title:o.seoTitle?{absolute:o.seoTitle}:o.name,description:o.seoDescription||o.description,openGraph:{title:o.seoTitle||o.name,description:o.seoDescription||o.description,...(o.imageUrl?{images:[{url:o.imageUrl,alt:o.imageAlt||o.name}]}:{})}};}
export default async function ProductPage({params}:Props){const result=await product((await params).slug);if(!result)notFound();return <OfferDetail offer={result.o} category={result.c}/>;}
