"use client";
import {useActionState} from "react";
import {twilioAction} from "./twilio-actions";
export function TwilioControls({mode,recipient}:{mode:"check"|"send"|"status";recipient?:string}){
 const [state,action,pending]=useActionState(twilioAction,{ok:false,message:""});
 return <form action={action} className="connection-progress-form"><input type="hidden" name="mode" value={mode}/>{mode==="send"&&<><p className="overview-note">One fixed, non-promotional SMS to the configured UK mobile ending {recipient}. Standard message charges may apply.</p><label><span><input name="confirmed" type="checkbox" required disabled={pending}/> I own or have permission to use this test number and approve this single potentially chargeable SMS.</span></label></>}<button type="submit" className="action secondary" disabled={pending}>{pending?"Checking…":mode==="check"?"Check Twilio connection":mode==="send"?"Send one test SMS":"Refresh delivery status"}</button><p role="status" style={{margin:0,fontSize:12,color:state.ok?"#16734a":"#a12626"}}>{state.message}</p></form>;
}
