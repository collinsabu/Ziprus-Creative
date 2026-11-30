import Link from "next/link";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Shop Products" };
const categories = ["Personalised gifts","Printing products","Branded merchandise","Custom clothing","Corporate gifts","Product bundles"];
export default function Shop(){return <><Link className="back" href="/">← Home</Link><section className="intro"><p className="eyebrow">Shop Products</p><h1>Make it personal.</h1><p>Explore our planned product categories. Pricing and ordering will be added as the catalogue is developed.</p></section><section className="category-grid" aria-label="Planned product categories">{categories.map(name=><article className="category" key={name}>{name}<small>Catalogue coming soon</small></article>)}</section></>;}
