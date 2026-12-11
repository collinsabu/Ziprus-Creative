"use client";
import {useActionState} from "react";
import {runIndexNowCheck} from "./indexnow-automation-actions";
import {ConnectionCheckButton} from "./connection-check-button";
export function IndexNowAutomationForm(){
 const [state,action,pending]=useActionState(runIndexNowCheck,{message:"",error:false});
 return <form action={action} className="connection-progress-form"><ConnectionCheckButton label="Check for changes now"/><p role="status" aria-live="polite" style={{color:state.error?"#a12626":"#245b91"}}>{pending?"Checking published content…":state.message}</p></form>;
}
