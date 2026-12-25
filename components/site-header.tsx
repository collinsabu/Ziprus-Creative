"use client";

import Link from "next/link";
import { useBasket } from "@/lib/basket";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

const links=[{href:"/",label:"Home"},{href:"/shop",label:"Shop"},{href:"/business-solutions",label:"Business Solutions"},{href:"/about",label:"About"},{href:"/contact",label:"Contact"},{href:"/faqs",label:"FAQs"},{href:"/blog",label:"Blog & Resources"}] as const;

export function SiteHeader({logo}:{logo:ReactNode}){
 const pathname=usePathname();
 const home=pathname==="/";
 const basketCount=useBasket().reduce((sum,line)=>sum+line.quantity,0);
 const [openFor,setOpenFor]=useState<string|null>(null);
 const open=openFor===pathname;
 const toggle=useRef<HTMLButtonElement>(null);
 const [searchFor,setSearchFor]=useState<string|null>(null);
 const searchOpen=searchFor===pathname;
 const searchToggle=useRef<HTMLButtonElement>(null);
 const searchInput=useRef<HTMLInputElement>(null);
 const header=useRef<HTMLElement>(null);
 const [solutionsFor,setSolutionsFor]=useState<string|null>(null);
 const solutionsOpen=solutionsFor===pathname;
 const solutionsToggle=useRef<HTMLButtonElement>(null),solutionsGroup=useRef<HTMLDivElement>(null);
 const close=()=>{setOpenFor(null);setSearchFor(null);setSolutionsFor(null);};
 useEffect(()=>{if(!solutionsOpen)return;const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!solutionsGroup.current?.contains(e.target))setSolutionsFor(null);};document.addEventListener("pointerdown",outside);return()=>document.removeEventListener("pointerdown",outside);},[solutionsOpen]);
 function closeSearch(restore=false){setSearchFor(null);if(restore)searchToggle.current?.focus();}
 useEffect(()=>{if(!searchOpen)return;searchInput.current?.focus();
  const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!header.current?.contains(e.target))setSearchFor(null);};
  document.addEventListener("pointerdown",outside);
  return()=>document.removeEventListener("pointerdown",outside);
 },[searchOpen]);
 const active=(href:string)=>href==="/shop"&&(pathname==="/basket"||pathname==="/search")?true:href==="/"?pathname==="/":pathname===href||pathname.startsWith(href+"/");
 return <header ref={header} className={"header site-header "+(home?"home-theme-header ":"")+(home||pathname.startsWith("/shop/products/")||pathname.startsWith("/shop/packages/")||pathname==="/basket"||pathname==="/shop/submit-idea"||pathname==="/shop/order-confirmation"||pathname==="/search"||pathname==="/contact"||pathname==="/about"||pathname==="/faqs"||pathname==="/blog"||pathname.startsWith("/blog/")||pathname==="/account"||pathname.startsWith("/account/")||pathname==="/business-solutions"||pathname.startsWith("/business-solutions/")||pathname==="/solutions"||pathname.startsWith("/solutions/")?"order-theme-header":"")} onKeyDown={event=>{if(event.key==="Escape"){if(searchOpen){event.preventDefault();closeSearch(true);}else if(solutionsOpen){event.preventDefault();setSolutionsFor(null);solutionsToggle.current?.focus();}else if(open){close();toggle.current?.focus();}}}}>
  <div className="shell nav">
   <Link className="brand" href="/" aria-label="Ziprus Creative home" onClick={close}>{logo}</Link>
   <nav className="desktop-nav" aria-label="Main navigation">{links.map(({href,label})=>href==="/business-solutions"?<div key={href} className={"public-solutions-menu"+(active("/solutions")?" specialist-active":"")} ref={solutionsGroup}><Link href={href} aria-current={active(href)?"page":undefined} onClick={close}>{label}</Link><button ref={solutionsToggle} className="public-solutions-toggle" type="button" aria-label="Explore business and specialist solutions" aria-expanded={solutionsOpen} aria-controls="public-solutions-dropdown" onClick={()=>{setSearchFor(null);setSolutionsFor(solutionsOpen?null:pathname);}}><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button><div className="public-solutions-dropdown" id="public-solutions-dropdown" hidden={!solutionsOpen}><Link href="/business-solutions" aria-current={active("/business-solutions")?"page":undefined} onClick={close}><strong>All Business Solutions</strong><small>Explore our core services and packages</small></Link><Link href="/solutions" aria-current={active("/solutions")?"page":undefined} onClick={close}><strong>Specialist Solutions</strong><small>Explore tailored services for specific projects and industries</small></Link></div></div>:<Link key={href} href={href} aria-current={active(href)?"page":undefined} onClick={close}>{label}</Link>)}</nav>
   {home&&<Link className="header-quote-link" href="/shop/submit-idea?source=homepage-quote" onClick={close}>Get a Free Quote</Link>}
   <div className="nav-tools">
    <form className="header-search-form" action={pathname.startsWith("/blog")?"/blog":"/search"} method="get" onSubmit={close}><button type="submit" aria-label={pathname.startsWith("/blog")?"Search articles":"Search products or services"}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 6 6"/></svg></button><input name="q" placeholder={pathname.startsWith("/blog")?"Search articles, guides...":"Search products, services..."} aria-label={pathname.startsWith("/blog")?"Search articles":"Search products or services"} maxLength={120}/></form>
    <button ref={searchToggle} className="header-search-toggle" type="button" aria-label={searchOpen?"Close search":"Open search"} aria-expanded={searchOpen} aria-controls="header-search-panel" onClick={()=>{setOpenFor(null);setSolutionsFor(null);setSearchFor(searchOpen?null:pathname);}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{searchOpen?<path d="m6 6 12 12M18 6 6 18"/>:<><circle cx="10.5" cy="10.5" r="6.6"/><path d="m15.5 15.5 4.8 4.8"/></>}</svg></button>
    <Link className="header-account-link" href="/account" aria-label="My Account" onClick={close}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M3 22v-3a9 9 0 0 1 18 0v3Z"/></svg></Link>
    <Link href="/basket" aria-label={"Basket, "+basketCount+" items"} onClick={close}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M1 3h3l3 13h13l3-10H5M8 19h12"/><circle cx="9" cy="21" r="1"/><circle cx="19" cy="21" r="1"/></svg><span className="basket-count" aria-hidden="true">{basketCount}</span></Link>
    <button ref={toggle} className="mobile-menu-toggle" type="button" aria-label={open?"Close navigation menu":"Open navigation menu"} aria-expanded={open} aria-controls="mobile-navigation" onClick={()=>{setSearchFor(null);setSolutionsFor(null);setOpenFor(open?null:pathname);}}>
     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">{open?<path d="m5 5 14 14M19 5 5 19"/>:<path d="M3 6h18M3 12h18M3 18h18"/>}</svg>
    </button>
   </div>
  </div>
  <div id="header-search-panel" className="header-search-panel" hidden={!searchOpen}>{searchOpen&&<form role="search" action={pathname.startsWith("/blog")?"/blog":"/search"} method="get" className="header-search-panel-inner" onSubmit={close}><label htmlFor="header-search-query">What are you looking for?</label><div className="header-search-field"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.6"/><path d="m15.5 15.5 4.8 4.8"/></svg><input ref={searchInput} id="header-search-query" name="q" type="search" placeholder={pathname.startsWith("/blog")?"Search articles, guides...":"Search products or services"} maxLength={120} required/><button type="submit">Search</button></div><button type="button" className="header-search-dismiss" onClick={()=>closeSearch(true)}>Close search</button></form>}</div>
  <nav id="mobile-navigation" className="mobile-navigation" aria-label="Mobile navigation" hidden={!open}>{links.map(({href,label})=>href==="/business-solutions"?<div key={href} className="public-solutions-mobile"><Link href={href} aria-current={active(href)?"page":undefined} onClick={close}>{label}<span aria-hidden="true">›</span></Link><Link className="public-solutions-child" href="/solutions" aria-current={active("/solutions")?"page":undefined} onClick={close}>Specialist Solutions<span aria-hidden="true">›</span></Link></div>:<Link key={href} href={href} aria-current={active(href)?"page":undefined} onClick={close}>{label}<span aria-hidden="true">›</span></Link>)}<Link href="/account" onClick={close}>My Account<span aria-hidden="true">›</span></Link></nav>
 </header>;
}
