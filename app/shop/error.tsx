"use client";
import Link from "next/link";
export default function ShopError({reset}:{reset:()=>void}){return <section className="intro"><h1>Shop temporarily unavailable</h1><p>We could not load the catalogue. Please try again.</p><button className="action" onClick={reset}>Try again</button><p><Link href="/">Return home</Link></p></section>;}
