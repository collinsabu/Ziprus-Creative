import {createHash} from "node:crypto";
export type ContractConfirmation={state:"queued"|"sending"|"accepted"|"review";agreementDigest:string;createdAt:Date;claimToken?:string;claimedAt?:Date;completedAt?:Date;providerId?:string;outcome?:string};
export function confirmationMessage(reference:string,digest:string,document:string){
 if(!/^ZC-Q-[A-F0-9]{8}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{12}$/.test(reference)||! /^[a-f0-9]{64}$/.test(digest)||!document.startsWith("ZIPRUS CREATIVE — ACCEPTED COMMERCIAL AGREEMENT")||!document.includes("Agreement fingerprint: "+digest+"\n")||!document.includes("Quotation: "+reference+"\n")||document.length>40000)return null;
 return {subject:"Your accepted Ziprus Creative agreement — "+reference,text:"Thank you for accepting your quotation. Please retain this email as a copy of your agreement. This message does not confirm any payment.\n\n"+document,idempotencyKey:"zc-contract-v1-"+createHash("sha256").update(reference+":"+digest).digest("hex")};
}
export function confirmationClaimValid(n:ContractConfirmation|undefined,digest:string,decidedAt:Date){
 return !!n&&n.state==="queued"&&n.agreementDigest===digest&&n.createdAt instanceof Date&&decidedAt instanceof Date&&Number.isFinite(decidedAt.getTime())&&n.createdAt.getTime()===decidedAt.getTime()&&!n.claimToken&&!n.claimedAt&&!n.completedAt&&!n.providerId;
}
export function confirmationWorkerEnabled(p:{production:boolean;enabled:boolean;scheduler:boolean;mail:boolean;secret:string}){
 return p.production&&p.enabled&&p.scheduler&&p.mail&&p.secret.length>=32&&p.secret.length<=256;
}
