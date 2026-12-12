"use client";
import {useActionState} from "react";
import {checkGroq} from "./groq-check-actions";
import {ConnectionCheckButton} from "./connection-check-button";
export function GroqCheckForm(){
 const [state,action,pending]=useActionState(checkGroq,{ok:false,message:""});
 return <form action={action} className="connection-progress-form"><p className="overview-note">This sends one fixed test prompt to Groq. No private records or metrics are included. It uses one AI request from the existing quota and may incur provider usage charges.</p><ConnectionCheckButton label="Test AI connection"/><p role="status" aria-live="polite" style={{margin:0,fontSize:".85rem",color:state.ok?"#16734a":"#a12626"}}>{pending?"Testing configured model…":state.message}</p></form>;
}
