"use client";
import {useState,type ReactNode} from "react";
export function FooterLogo({url,fallback}:{url:string|null;fallback:ReactNode}){
 const [failed,setFailed]=useState<string|null>(null);
 return url&&failed!==url?<img className="custom-footer-logo" src={url} alt="Ziprus Creative" width={1000} height={330} onError={()=>setFailed(url)}/>:<span className="footer-logo-fallback">{fallback}</span>;
}
