"use client";
import Link from "next/link";
import {useState,useRef,type ReactNode} from "react";
import {AdminToastProvider,type ToastNotice} from "./admin-toasts";
export function AdminShell({sidebar,children,name,role,section,notice,noticeKey}:{sidebar:ReactNode;children:ReactNode;name:string;role:string;section:string;notice?:ToastNotice;noticeKey?:string}){
 const [menuOpen,setMenuOpen]=useState(false);const menuButton=useRef<HTMLButtonElement>(null);
 const initials=name.trim().split(/\s+/).slice(0,2).map(s=>s[0]?.toUpperCase()).join("")||"ZC";
 return <AdminToastProvider notice={notice} noticeKey={noticeKey}><section className={"cms-shell admin-app"+(menuOpen?" admin-menu-open":"")} onKeyDown={e=>{if(e.key==="Escape"&&menuOpen){setMenuOpen(false);menuButton.current?.focus();}}}>
 <aside id="admin-sidebar" className="cms-side" onClick={e=>{if(e.target instanceof Element&&e.target.closest("a"))setMenuOpen(false);}}>{sidebar}</aside>
 <div className="admin-workspace"><header className="admin-topbar"><div className="admin-topbar-brand"><button ref={menuButton} type="button" className="admin-menu-toggle" aria-label={menuOpen?"Close administration menu":"Open administration menu"} aria-expanded={menuOpen} aria-controls="admin-sidebar" onClick={()=>setMenuOpen(v=>!v)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button><div><strong>Ziprus Creative</strong><small>Administration Portal</small></div></div><div className="admin-topbar-actions"><Link className="admin-overview-link" href="/admin" aria-current={section==="overview"?"page":undefined}>Overview</Link><Link href="/admin?section=account" className="admin-profile" aria-label={"My account — "+name}><span className="admin-avatar" aria-hidden="true">{initials}</span><span><strong>{name}</strong><small>{role}</small></span></Link></div></header><div className="cms-content">{children}</div></div></section></AdminToastProvider>;
}
