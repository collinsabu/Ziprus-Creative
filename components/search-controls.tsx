"use client";
import Link from "next/link";
import {useState} from "react";
import {addBasket} from "@/lib/basket";
export function SearchCartIcon(){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 3h3l3 13h13l3-10H5M8 19h12"/><circle cx="9" cy="21" r="1"/><circle cx="19" cy="21" r="1"/></svg>}
export function SearchCardAction({id,href,quick,quote}:{id:string;href:string;quick:boolean;quote:boolean}){
 const [status,setStatus]=useState("");
 if(!quick)return <Link className="search-card-action" href={href}><SearchCartIcon/>{quote?"View & Enquire":"Choose Options"}</Link>;
 return <><button type="button" className="search-card-action" onClick={()=>{try{addBasket({id,quantity:1,design:"discuss"});setStatus("Added to basket");}catch{setStatus("Unable to add. Please open the product.");}}}><SearchCartIcon/>{status==="Added to basket"?"Add Another":"Add to Basket"}</button><div className="search-card-feedback" role="status">{status}{status==="Added to basket"&&<> · <Link href="/basket">View basket</Link></>}</div></>;
}
export function SearchPriceRange({ceiling,low,high,enabled}:{ceiling:number;low:number;high:number;enabled:boolean}){
 const [min,setMin]=useState(low),[max,setMax]=useState(high),[active,setActive]=useState(enabled);
 const gbp=(n:number)=>new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(n);
 return <div className="search-price-filter"><label className="search-check"><input type="checkbox" name="priced" value="1" checked={active} onChange={e=>setActive(e.target.checked)}/> Filter by price</label><div className="search-price-sliders"><label>Minimum price <input type="range" name="min" min={0} max={ceiling} step={0.01} value={min} disabled={!active} onChange={e=>setMin(Math.min(Number(e.target.value),max))}/></label><label>Maximum price <input type="range" name="max" min={0} max={ceiling} step={0.01} value={max} disabled={!active} onChange={e=>setMax(Math.max(Number(e.target.value),min))}/></label></div><p>{gbp(min)} – {gbp(max)}</p><small>Price-on-request items are excluded when enabled.</small></div>
}
