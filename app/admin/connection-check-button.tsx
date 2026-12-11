"use client";
import {useFormStatus} from "react-dom";
export function ConnectionCheckButton({label="Check connection"}:{label?:string}){
 const {pending}=useFormStatus();
 return <button type="submit" className="action secondary" disabled={pending} aria-busy={pending}><span role="status" aria-live="polite">{pending?"Connecting / checking…":label}</span></button>;
}
