"use client";
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import styles from "./admin-toast.module.css";
export type ToastKind="success"|"error"|"warning"|"info";
export type ToastNotice={kind:ToastKind;title:string;message?:string};
type ToastItem=ToastNotice&{id:number};
const ToastContext=createContext<((notice:ToastNotice)=>void)|null>(null);
function ToastCard({item,dismiss}:{item:ToastItem;dismiss:(id:number)=>void}){
 useEffect(()=>{if(item.kind==="error")return;const timer=window.setTimeout(()=>dismiss(item.id),item.kind==="warning"?8500:5000);return ()=>window.clearTimeout(timer);},[item.id,item.kind,dismiss]);
 return <div className={styles.toast+" "+styles[item.kind]} role={item.kind==="error"?"alert":"status"}><span className={styles.symbol} aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{item.kind==="success"?<path d="m5 12 4 4L19 6"/>:item.kind==="error"?<path d="m7 7 10 10M17 7 7 17"/>:item.kind==="warning"?<path d="M12 6v7m0 4h.01"/>:<path d="M12 11v6m0-10h.01"/>}</svg></span><div className={styles.copy}><strong>{item.title}</strong>{item.message&&<p>{item.message}</p>}</div><button type="button" className={styles.close} onClick={()=>dismiss(item.id)} aria-label="Dismiss notification">×</button></div>;
}
export function AdminToastProvider({children,notice,noticeKey}:{children:ReactNode;notice?:ToastNotice;noticeKey?:string}){
 const [items,setItems]=useState<ToastItem[]>([]),serial=useRef(0),seen=useRef("");
 const push=useCallback((n:ToastNotice)=>{const id=++serial.current;setItems(old=>[...old.slice(-2),{...n,id}]);},[]);
 const dismiss=useCallback((id:number)=>setItems(old=>old.filter(t=>t.id!==id)),[]);
 useEffect(()=>{if(!notice||!noticeKey){seen.current="";return;}if(seen.current!==noticeKey){seen.current=noticeKey;push(notice);}},[notice,noticeKey,push]);
 return <ToastContext.Provider value={push}>{children}{items.length>0&&typeof document!=="undefined"&&createPortal(<div className={styles.stack} aria-label="Action notifications">{items.map(item=><ToastCard key={item.id} item={item} dismiss={dismiss}/>)}</div>,document.body)}</ToastContext.Provider>;
}
export function useActionToast(result:object,notice:ToastNotice|null){
 const push=useContext(ToastContext),previous=useRef<object|null>(null);
 useEffect(()=>{if(!notice||!push||previous.current===result)return;previous.current=result;push(notice);},[result,notice,push]);
}

export function useToast(){const push=useContext(ToastContext);return useCallback((notice:ToastNotice)=>{push?.(notice);},[push]);}
export function StatusToast({notice,noticeKey}:{notice:ToastNotice;noticeKey:string}){const push=useContext(ToastContext),seen=useRef("");useEffect(()=>{const token=new URLSearchParams(window.location.search).get("notification");const key=noticeKey+(token?":"+token:"");if(push&&seen.current!==key){seen.current=key;push(notice);}},[push,notice,noticeKey]);return null;}
