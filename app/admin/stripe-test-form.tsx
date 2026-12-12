"use client";
import {useActionState} from "react";
import {stripeTestAction} from "./stripe-test-actions";
export function StripeTestForm({mode,jobId="",revision=0,id="",label}:{mode:"demo"|"webhook-demo"|"quote-deposit-demo"|"quote-balance-demo"|"deposit"|"balance"|"refresh";jobId?:string;revision?:number;id?:string;label:string}){
 const [state,action,pending]=useActionState(stripeTestAction,{ok:false,message:""});
 return <form action={action} className="staff-form"><input type="hidden" name="mode" value={mode}/><input type="hidden" name="jobId" value={jobId}/><input type="hidden" name="revision" value={revision}/><input type="hidden" name="id" value={id}/>{mode!=="refresh"&&<label><span><input type="checkbox" name="confirmed" required disabled={pending}/> Create a simulated payment only. Do not send this test link to customers.</span></label>}<button className="action secondary" disabled={pending}>{pending?"Checking…":label}</button><p role="status" style={{fontSize:12,margin:0,color:state.ok?"#16734a":"#a12626"}}>{state.message}</p></form>;
}
