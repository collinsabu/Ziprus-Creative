import Link from "next/link";
import type { Metadata } from "next";
import { getCategories,getPublishedPackages } from "@/lib/shop-catalogue";
import { PackageCard } from "@/components/package-card";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Printing & Personalised Product Packages",description:"Explore branded gifts, business printing, clothing and event packages from Ziprus Creative in Cardiff, UK."};
export default async function Packages(){const [packages,categories]=await Promise.all([getPublishedPackages(),getCategories()]);return <div className="shop-page"><nav className="shop-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/shop">Shop</Link><span>/</span><span aria-current="page">Packages</span></nav><section className="shop-section"><h1>Product Packages</h1><p>Explore coordinated printing and personalised product packages. Prices are shown in pounds sterling.</p>{packages.length?<div className="shop-grid shop-featured-grid">{packages.map(o=><PackageCard key={o._id} offer={o} category={categories.find(c=>c._id===o.category)}/>)}</div>:<div className="shop-empty"><h2>Packages are being prepared</h2><p>Contact us to discuss a bespoke package.</p><Link className="action" href="/contact">Get in touch</Link></div>}</section><Link className="back" href="/shop">← Back to shop</Link></div>;}
