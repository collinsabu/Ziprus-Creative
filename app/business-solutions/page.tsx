import Link from "next/link";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Business Solutions" };
const services = ["Graphic design","Business branding","Website development","Digital marketing","Business automation","Online services"];
export default function Solutions(){return <><Link className="back" href="/">← Home</Link><section className="intro"><p className="eyebrow">Business Solutions</p><h1>Support for your business.</h1><p>Creative and digital services designed around your business needs. Service packages and quotations are coming soon.</p></section><section className="category-grid" aria-label="Planned services">{services.map(name=><article className="category" key={name}>{name}<small>Details coming soon</small></article>)}</section></>;}
