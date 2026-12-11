"use client";
import {useState} from "react";
export function SeoProposalFields({title,description,reason}:{title:string;description:string;reason:string}){
 const [t,setT]=useState(title.slice(0,65)),[d,setD]=useState(description.slice(0,165)),[r,setR]=useState(reason);
 return <><label>Proposed search title (including brand suffix, if applicable)<input name="title" maxLength={65} required value={t} onChange={e=>setT(e.target.value)}/><small>{t.length}/65</small></label><label>Proposed meta description<textarea name="description" maxLength={165} rows={3} required value={d} onChange={e=>setD(e.target.value)}/><small>{d.length}/165</small></label><label>Reason for the change<textarea name="reason" maxLength={1000} rows={3} required value={r} onChange={e=>setR(e.target.value)}/></label><div className="cms-media-card"><small>Illustrative search snippet · search engines may rewrite these fields</small><p style={{fontSize:"1.08rem",color:"#1a4d9d",overflowWrap:"anywhere",margin:"8px 0"}}>{t||"Proposed title"}</p><p style={{overflowWrap:"anywhere",margin:0}}>{d||"Proposed description"}</p></div></>;
}
export function SeoCopy({value,label}:{value:string;label:string}){
 const [message,setMessage]=useState("");
 return <><button type="button" className="action secondary" onClick={async()=>{try{await navigator.clipboard.writeText(value);setMessage("Copied");}catch{setMessage("Copy unavailable; select the text manually.");}}}>{label}</button><small role="status">{message}</small></>;
}
