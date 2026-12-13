export type PilotPlan={state:"ready"|"open";mode:"deposit"|"balance";amount:number}|{state:"waiting"|"review"|"complete"};
type PilotRow={mode:string;status:string;amount:number;confirmed:boolean;review:boolean;sameRevision:boolean;usable:boolean};
const validAmount=(p:number)=>Number.isSafeInteger(p)&&p>=30&&p<=99999999;
// Fail closed on changed, duplicate, expired, refunded or uncertain pilot records.
export function quotationPilotPlan(total:number,deposit:number,hasPayments:boolean,rows:PilotRow[]):PilotPlan{
 if(hasPayments||!validAmount(total)||!validAmount(deposit)||deposit>total||!validAmount(total-deposit)||rows.length>2||rows.some(r=>!r.sameRevision||r.review||!["deposit","balance"].includes(r.mode)))return {state:"review"};
 const d=rows.filter(r=>r.mode==="deposit"),b=rows.filter(r=>r.mode==="balance");
 if(d.length>1||b.length>1||d.some(r=>r.amount!==deposit)||b.some(r=>r.amount!==total-deposit)||(!d[0]?.confirmed&&b.length))return {state:"review"};
 const mode=d[0]?.confirmed?"balance":"deposit",amount=mode==="deposit"?deposit:total-deposit,row=mode==="deposit"?d[0]:b[0];
 if(!row)return {state:"ready",mode,amount};
 if(row.confirmed)return {state:"complete"};
 if(row.status==="open"&&row.usable)return {state:"open",mode,amount};
 if(["creating","pending","paid-test"].includes(row.status))return {state:"waiting"};
 return {state:"review"};
}
