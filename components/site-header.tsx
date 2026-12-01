"use client";

import Link from "next/link";
import { useBasket } from "@/lib/basket";
import { usePathname } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";

const links=[{href:"/",label:"Home"},{href:"/shop",label:"Shop"},{href:"/business-solutions",label:"Business Solutions"},{href:"/about",label:"About"},{href:"/contact",label:"Contact"}] as const;

export function SiteHeader({logo}:{logo:ReactNode}){
 const pathname=usePathname();
 const basketCount=useBasket().reduce((sum,line)=>sum+line.quantity,0);
 const [openFor,setOpenFor]=useState<string|null>(null);
 const open=openFor===pathname;
 const toggle=useRef<HTMLButtonElement>(null);
 const close=()=>setOpenFor(null);
 const active=(href:string)=>href==="/shop"&&(pathname==="/basket"||pathname==="/search")?true:href==="/"?pathname==="/":pathname===href||pathname.startsWith(href+"/");
 return <header className={"header site-header "+(pathname.startsWith("/shop/products/")||pathname.startsWith("/shop/packages/")||pathname==="/basket"||pathname==="/shop/submit-idea"||pathname==="/shop/order-confirmation"||pathname==="/search"?"order-theme-header":"")} onKeyDown={event=>{if(event.key==="Escape"&&open){close();toggle.current?.focus();}}}>
  <div className="shell nav">
   <Link className="brand" href="/" aria-label="Ziprus Creative home" onClick={close}>{logo}</Link>
   <nav className="desktop-nav" aria-label="Main navigation">{links.map(({href,label})=><Link key={href} href={href} aria-current={active(href)?"page":undefined} onClick={close}>{label}</Link>)}</nav>
   <div className="nav-tools">
    <form className="header-search-form" action="/search" method="get" onSubmit={close}><button type="submit" aria-label="Search products or services"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 6 6"/></svg></button><input name="q" placeholder="Search products, services..." aria-label="Search products or services" maxLength={120}/></form>
    <Link className="header-search-link" href="/search" aria-label="Search" onClick={close}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 6 6"/></svg></Link>
    <Link href="/basket" aria-label={"Basket, "+basketCount+" items"} onClick={close}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M1 3h3l3 13h13l3-10H5M8 19h12"/><circle cx="9" cy="21" r="1"/><circle cx="19" cy="21" r="1"/></svg><span className="basket-count" aria-hidden="true">{basketCount}</span></Link>
    <button ref={toggle} className="mobile-menu-toggle" type="button" aria-label={open?"Close navigation menu":"Open navigation menu"} aria-expanded={open} aria-controls="mobile-navigation" onClick={()=>setOpenFor(open?null:pathname)}>
     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">{open?<path d="m5 5 14 14M19 5 5 19"/>:<path d="M3 6h18M3 12h18M3 18h18"/>}</svg>
    </button>
   </div>
  </div>
  {!pathname.startsWith("/admin")&&<form className="shell mobile-search-form" role="search" action="/search" method="get" onSubmit={close}><div className="mobile-search-field"><input name="q" type="search" placeholder="Search products, services..." aria-label="Search products or services" maxLength={120} required/><button type="submit" aria-label="Search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 6 6"/></svg></button></div></form>}
  <nav id="mobile-navigation" className="mobile-navigation" aria-label="Mobile navigation" hidden={!open}>{links.map(({href,label})=><Link key={href} href={href} aria-current={active(href)?"page":undefined} onClick={close}>{label}<span aria-hidden="true">›</span></Link>)}</nav>
 </header>;
}
