"use client";
import {useActionState} from "react";
import {indexNowAction,type IndexNowActionState} from "./indexnow-actions";
import {ConnectionCheckButton} from "./connection-check-button";
const initial:IndexNowActionState={status:"idle",message:""};
export function IndexNowForm({mode,origin}:{mode:"verify"|"submit";origin:string}){
 const [state,action,pending]=useActionState(indexNowAction,initial);
 return <form action={action} className="connection-progress-form">
 <input type="hidden" name="mode" value={mode}/>
 {mode==="submit"&&<><label>Published page URL<input type="url" name="url" required maxLength={500} placeholder={origin+"/"}/></label><label><span><input type="checkbox" name="confirmed" required/> I confirm this is a new or changed page, or the initial setup test.</span></label></>}
 <ConnectionCheckButton label={mode==="verify"?"Verify IndexNow key":"Submit URL to IndexNow"}/>
 <p role="status" aria-live="polite" style={{margin:0,color:pending?"#245b91":state.status==="success"?"#16734a":state.status==="error"?"#a12626":"#925b0b",fontWeight:600,fontSize:".85rem"}}>{pending?(mode==="verify"?"Checking the public key file…":"Submitting the URL…"):state.message}</p>
 </form>;
}
