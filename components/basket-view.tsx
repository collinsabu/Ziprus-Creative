"use client";
import Link from "next/link";
import { useEffect,useState } from "react";
import { useBasket,saveBasket,designLabels,money } from "@/lib/basket";
type Item={id:string;name:string;kind:"product"|"package";pricing:"quote"|"fixed"|"from";pricePence:number|null;image:string;min:number;step:number};
export function BasketView(){
 const lines=useBasket(),ids=[...new Set(lines.map(l=>l.id))].sort().map(id=>"id="+encodeURIComponent(id)).join("&");
 const [result,setResult]=useState<{key:string;items:Item[];error:boolean}>({key:"",items:[],error:false});
 const [notice,setNotice]=useState("");
 useEffect(()=>{if(!ids)return;const controller=new AbortController();fetch("/api/shop/basket?"+ids,{cache:"no-store",signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();const d=await r.json();if(!Array.isArray(d.items))throw Error();setResult({key:ids,items:d.items,error:false});}).catch(()=>{if(!controller.signal.aborted)setResult({key:ids,items:[],error:true});});return()=>controller.abort();},[ids]);
 const ready=result.key===ids&&!result.error;
 const get=(id:string)=>result.items.find(o=>o.id===id);
 const valid=(i:Item,q:number)=>Number.isInteger(q)&&q>=i.min&&q<=10000&&(q-i.min)%i.step===0;
 const priced=ready?lines.reduce((sum,l)=>{const o=get(l.id);return sum+(o&&o.pricing!=="quote"&&o.pricePence!==null&&valid(o,l.quantity)?o.pricePence*l.quantity:0);},0):0;
 const from=ready&&lines.some(l=>get(l.id)?.pricing==="from");
 const pending=ready&&lines.some(l=>{const o=get(l.id);return !o||!valid(o,l.quantity)||o.pricing==="quote"||o.pricePence===null;});
 function change(index:number,quantity:number){try{const next=[...lines];next[index]={...next[index],quantity};saveBasket(next);setNotice("");}catch{setNotice("Unable to update your basket.");}}
 function remove(index:number){try{saveBasket(lines.filter((_,i)=>i!==index));setNotice("");}catch{setNotice("Unable to update your basket.");}}
 return <div className="shop-page basket-page"><h1>Your Basket</h1>{!lines.length?<div className="shop-empty"><h2>Your basket is empty</h2><p>Explore our products and packages to get started.</p><Link className="action" href="/shop">Explore the shop →</Link></div>:<><div className="basket-layout"><div>{!ready&&<p role="status">{result.key===ids&&result.error?"Could not load current catalogue prices. Refresh to try again.":"Checking current catalogue prices…"}</p>}{lines.map((l,i)=>{const o=ready?get(l.id):undefined;return <article className="basket-line" key={l.id+"-"+l.design}>{o?.image&&<img src={o.image} alt={o.name} width={100} height={100}/>}<div><h2>{o?.name||l.id.replace(/-/g," ")}</h2><p>{designLabels[l.design]}</p>{o?<><strong>{o.pricing==="quote"||o.pricePence===null?"Price on request":(o.pricing==="from"?"From ":"")+money(o.pricePence)}</strong><div className="basket-qty"><label>Quantity <input key={l.quantity} type="number" min={o.min} max={10000} step={o.step} defaultValue={l.quantity} onBlur={e=>{const q=Number(e.target.value);if(valid(o,q))change(i,q);else{e.target.value=String(l.quantity);setNotice("Choose a valid quantity for this product.");}}}/></label></div>{!valid(o,l.quantity)&&<p>Quantity needs to be updated.</p>}</>:ready?<p>This item is no longer available.</p>:<p>Quantity: {l.quantity}</p>}<button className="basket-remove" onClick={()=>remove(i)}>Remove</button></div></article>})}</div><aside className="basket-summary"><h2>Order summary</h2><p>{lines.length} item selections</p><strong>{ready?(from?"From ":"")+money(priced):"—"}</strong>{pending&&<p>Some items require a quote or a quantity update and are not included in this estimate.</p>}<p>Delivery and any design charges will be confirmed. No payment is taken online.</p><p>Order submission is not enabled yet.</p><Link className="action" href="/shop">Continue shopping</Link></aside></div><p role="status">{notice}</p></>}</div>;
}
