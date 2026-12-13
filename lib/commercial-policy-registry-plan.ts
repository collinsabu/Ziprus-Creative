import {createHash} from "node:crypto";
export type ApprovedPolicy={_id:string;draftVersion:string;termsText:string;digest:string;approvedBy:string;approvedAt:Date};
const version=(v:string)=>{if(!/^draft-\d{4}-\d{2}-\d{2}-v[1-9]\d{0,3}$/.test(v))return false;const day=v.slice(6,16),d=new Date(day+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day;};
const fingerprint=(v:string,t:string)=>createHash("sha256").update(JSON.stringify([v,t])).digest("hex");
export function policyApproval(draftVersion:string,termsText:string,ownerId:string,approvedAt:Date,confirmed:boolean):ApprovedPolicy|null{
 if(!confirmed||!version(draftVersion)||termsText.trim()!==termsText||termsText.length<50||termsText.length>20000||!ownerId||ownerId.length>254||!(approvedAt instanceof Date)||!Number.isFinite(approvedAt.getTime()))return null;
 const _id=draftVersion.slice(6);
 return {_id,draftVersion,termsText,digest:fingerprint(_id,termsText),approvedBy:ownerId,approvedAt};
}
export function approvedPolicyMatches(p:ApprovedPolicy|undefined|null,draftVersion:string,termsText:string){
 if(!p||!version(draftVersion)||p._id!==draftVersion.slice(6)||p.draftVersion!==draftVersion||p.termsText!==termsText||typeof p.approvedBy!=="string"||!p.approvedBy||!(p.approvedAt instanceof Date)||!Number.isFinite(p.approvedAt.getTime()))return false;
 return p.digest===fingerprint(p._id,p.termsText);
}
// Approval is not permission to publish a binding contract or charge a customer.
export function policyApprovalEnabled(v:string|undefined){return v==="true";}
