"use client";
import {useActionState} from "react";
import {checkBing,type BingActionState} from "./bing-actions";
import {ConnectionCheckButton} from "./connection-check-button";
const initial:BingActionState={status:"idle",message:""};
export function BingCheckForm({label="Check Bing access"}:{label?:string}){
 const [state,action,pending]=useActionState(checkBing,initial);
 return <form action={action} className="connection-progress-form"><ConnectionCheckButton label={label}/><p role="status" aria-live="polite" style={{margin:0,color:pending?"#245b91":state.status==="error"?"#a12626":"#16734a",fontSize:".85rem"}}>{pending?"Checking Bing access and retrieving reports…":state.message}</p></form>;
}
