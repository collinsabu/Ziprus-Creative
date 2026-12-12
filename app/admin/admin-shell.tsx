"use client";
import Link from "next/link";
import {useEffect,useState,useRef,type ReactNode,type KeyboardEvent} from "react";
import {AdminToastProvider,type ToastNotice} from "./admin-toasts";
import styles from "./admin-drawer.module.css";
const mobileQuery="(max-width: 1023px)";
export function AdminShell({sidebar,children,name,role,section,notice,noticeKey}:{sidebar:ReactNode;children:ReactNode;name:string;role:string;section:string;notice?:ToastNotice;noticeKey?:string}){
 const [menuOpen,setMenuOpen]=useState(false),[mobile,setMobile]=useState(false);
 const menuButton=useRef<HTMLButtonElement>(null),closeButton=useRef<HTMLButtonElement>(null),drawer=useRef<HTMLElement>(null),wasOpen=useRef(false);
 const open=mobile&&menuOpen;
 const initials=name.trim().split(/\s+/).slice(0,2).map(s=>s[0]?.toUpperCase()).join("")||"ZC";
 useEffect(()=>{
  const media=window.matchMedia(mobileQuery);
  const sync=()=>{setMobile(media.matches);if(!media.matches)setMenuOpen(false);};
  sync();media.addEventListener("change",sync);
  return ()=>media.removeEventListener("change",sync);
 },[]);
 useEffect(()=>{setMenuOpen(false);},[section]);
 useEffect(()=>{
  if(!open){
   if(wasOpen.current&&window.matchMedia(mobileQuery).matches)menuButton.current?.focus({preventScroll:true});
   wasOpen.current=false;return;
  }
  wasOpen.current=true;
  const html=document.documentElement,body=document.body;
  const previous={html:html.style.overflow,body:body.style.overflow,overscroll:html.style.overscrollBehavior};
  html.style.overflow="hidden";body.style.overflow="hidden";html.style.overscrollBehavior="none";
  closeButton.current?.focus({preventScroll:true});
  const ensureFocus=(e:FocusEvent)=>{if(e.target instanceof Node&&!drawer.current?.contains(e.target))closeButton.current?.focus({preventScroll:true});};
  document.addEventListener("focusin",ensureFocus);
  return ()=>{document.removeEventListener("focusin",ensureFocus);html.style.overflow=previous.html;body.style.overflow=previous.body;html.style.overscrollBehavior=previous.overscroll;};
 },[open]);
 function handleKeys(e:KeyboardEvent<HTMLElement>){
  if(!open)return;
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();setMenuOpen(false);return;}
  if(e.key!=="Tab")return;
  const items=Array.from(drawer.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),summary,input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')||[]).filter(el=>el.tabIndex>=0&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=="hidden");
  if(!items.length){e.preventDefault();closeButton.current?.focus();return;}
  const first=items[0],last=items[items.length-1],active=document.activeElement;
  if(e.shiftKey&&(active===first||!drawer.current?.contains(active))){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&(active===last||!drawer.current?.contains(active))){e.preventDefault();first.focus();}
 }
 return <AdminToastProvider notice={notice} noticeKey={noticeKey}><section className={"cms-shell admin-app "+styles.shell+(open?" admin-menu-open":"")} onKeyDown={handleKeys}>
 <div className={styles.backdrop} aria-hidden="true" onClick={()=>setMenuOpen(false)}/>
 <aside ref={drawer} id="admin-sidebar" className={"cms-side "+styles.drawer} role={open?"dialog":undefined} aria-modal={open?true:undefined} aria-label="Administration menu" aria-hidden={mobile&&!open?true:undefined} inert={mobile&&!open} onClick={e=>{if(open&&e.target instanceof Element&&e.target.closest("a"))setMenuOpen(false);}}>
 <div className={styles.drawerHeader}><div><strong>Navigation</strong><small>Administration portal</small></div><button ref={closeButton} className={styles.close} type="button" aria-label="Close administration menu" onClick={()=>setMenuOpen(false)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
 {sidebar}</aside>
 <div className={"admin-workspace "+styles.workspace} inert={open}><header className="admin-topbar"><div className="admin-topbar-brand"><button ref={menuButton} type="button" className={"admin-menu-toggle "+styles.toggle} aria-label={open?"Close administration menu":"Open administration menu"} aria-expanded={open} aria-controls="admin-sidebar" onClick={()=>{setMobile(window.matchMedia(mobileQuery).matches);setMenuOpen(v=>!v);}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></svg></button><div><strong>Ziprus Creative</strong><small>Administration Portal</small></div></div><div className="admin-topbar-actions"><Link className="admin-overview-link" href="/admin" aria-current={section==="overview"?"page":undefined}>Overview</Link><Link href="/admin?section=account" className="admin-profile" aria-label={"My account — "+name}><span className="admin-avatar" aria-hidden="true">{initials}</span><span><strong>{name}</strong><small>{role}</small></span></Link></div></header><div className="cms-content">{children}</div></div></section></AdminToastProvider>;
}
