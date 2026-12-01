"use client";
import { useSyncExternalStore } from "react";
export type DesignChoice="ready"|"help"|"discuss";
export type BasketLine={id:string;quantity:number;design:DesignChoice;printType?:string;colour?:string};
const key="ziprus-creative-basket-v1", event="ziprus-basket-change";
const valid=(v:BasketLine)=>v&&typeof v.id==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.id)&&v.id.length<=80&&Number.isInteger(v.quantity)&&v.quantity>0&&v.quantity<=10000&&["ready","help","discuss"].includes(v.design)&&[v.printType,v.colour].every(s=>s===undefined||typeof s==="string"&&s.length<=80);
function snapshot(){try{return localStorage.getItem(key)||"[]";}catch{return "[]";}}
function parse(raw:string):BasketLine[]{try{const a=JSON.parse(raw);return Array.isArray(a)?a.filter(valid).slice(0,40):[];}catch{return [];}}
function subscribe(fn:()=>void){window.addEventListener(event,fn);window.addEventListener("storage",fn);return()=>{window.removeEventListener(event,fn);window.removeEventListener("storage",fn);};}
export function useBasket(){return parse(useSyncExternalStore(subscribe,snapshot,()=>"[]"));}
export function saveBasket(lines:BasketLine[]){if(lines.length>40||!lines.every(valid))throw new Error("Basket limit reached.");localStorage.setItem(key,JSON.stringify(lines));window.dispatchEvent(new Event(event));}
export function addBasket(line:BasketLine){const rows=parse(snapshot());const index=rows.findIndex(r=>r.id===line.id&&r.design===line.design&&(r.printType||"")===(line.printType||"")&&(r.colour||"")===(line.colour||""));if(index>=0)rows[index]={...line,quantity:rows[index].quantity+line.quantity};else rows.push(line);saveBasket(rows);}
export const designLabels:Record<DesignChoice,string>={ready:"I have artwork",help:"I need design support",discuss:"Discuss requirements"};
export const money=(pence:number)=>new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(pence/100);
