export type JournalPayment={id:string;mode:string;amount:number;refunded:number;checkedAt:string};
export type JournalEntry={key:string;paymentId:string;kind:"payment"|"refund-adjustment";amount:number;checkedAt:string;postedAt:string};
export type SandboxJournal={revision:number;total:number;deposit:number;payments:JournalPayment[];entries:JournalEntry[]};
export function planJournal(total:number,deposit:number,prior:SandboxJournal|null,incoming:JournalPayment[],now:string){
 const review=(reason:string)=>({state:"review" as const,reason});
 const valid=(r:JournalPayment)=>!!r&&/^[a-f0-9]{64}$/.test(r.id)&&["deposit","balance"].includes(r.mode)&&Number.isSafeInteger(r.amount)&&r.amount>=30&&r.amount===(r.mode==="deposit"?deposit:total-deposit)&&Number.isSafeInteger(r.refunded)&&r.refunded>=0&&r.refunded<=r.amount&&Number.isFinite(Date.parse(r.checkedAt))&&new Date(r.checkedAt).toISOString()===r.checkedAt;
 const validRows=(rows:JournalPayment[])=>Array.isArray(rows)&&rows.length<=2&&rows.every(valid)&&new Set(rows.map(r=>r.id)).size===rows.length&&new Set(rows.map(r=>r.mode)).size===rows.length&&(!rows.some(r=>r.mode==="balance")||rows.some(r=>r.mode==="deposit"));
 if(!Number.isSafeInteger(total)||total<=0||total>99999999||!Number.isSafeInteger(deposit)||deposit<30||total-deposit<30||!validRows(incoming)||!incoming.length||!Number.isFinite(Date.parse(now)))return review("Invalid or incomplete evidence");
 const previous=prior?.payments??[],oldEntries=prior?.entries??[];
 if(!validRows(previous)||!Array.isArray(oldEntries)||oldEntries.length>200||new Set(oldEntries.map(e=>e.key)).size!==oldEntries.length||prior&&(!Number.isSafeInteger(prior.revision)||prior.revision<1||prior.total!==total||prior.deposit!==deposit))return review("Stored journal requires review");
 // Validate existing entry history against each payment's original amount and cumulative refund.
 if(oldEntries.some(e=>!previous.some(r=>r.id===e.paymentId)||!Number.isSafeInteger(e.amount)||e.amount===0||!["payment","refund-adjustment"].includes(e.kind)||!Number.isFinite(Date.parse(e.checkedAt))||!Number.isFinite(Date.parse(e.postedAt))))return review("Stored entry invalid");
 for(const r of previous){
  const es=oldEntries.filter(e=>e.paymentId===r.id),gross=es.filter(e=>e.kind==="payment");
  if(gross.length!==1||gross[0].amount!==r.amount||gross[0].key!==r.id+":payment"||es.reduce((n,e)=>n+e.amount,0)!==r.amount-r.refunded)return review("Stored journal totals disagree");
  const next=incoming.find(x=>x.id===r.id);
  if(!next||next.mode!==r.mode||next.amount!==r.amount||next.checkedAt<r.checkedAt||next.checkedAt===r.checkedAt&&next.refunded!==r.refunded)return review("Missing, stale or conflicting evidence");
 }
 const payments=[...incoming].sort((a,b)=>a.mode===b.mode?0:a.mode==="deposit"?-1:1);
 const added:JournalEntry[]=[];
 for(const r of payments){
  const old=previous.find(v=>v.id===r.id);
  if(!old)added.push({key:r.id+":payment",paymentId:r.id,kind:"payment",amount:r.amount,checkedAt:r.checkedAt,postedAt:now});
  const delta=(old?.refunded??0)-r.refunded;
  if(delta)added.push({key:r.id+":refund:"+r.checkedAt,paymentId:r.id,kind:"refund-adjustment",amount:delta,checkedAt:r.checkedAt,postedAt:now});
 }
 const entries=[...oldEntries,...added];
 if(entries.length>200||new Set(entries.map(e=>e.key)).size!==entries.length)return review("Journal capacity or duplicate entry");
 const gross=payments.reduce((n,r)=>n+r.amount,0),refunds=payments.reduce((n,r)=>n+r.refunded,0),net=gross-refunds;
 if(gross>total||net<0||entries.reduce((n,e)=>n+e.amount,0)!==net)return review("Journal balance mismatch");
 const changed=!prior||added.length>0||JSON.stringify(previous)!==JSON.stringify(payments);
 return {state:"ready" as const,changed,added:added.length,journal:{revision:(prior?.revision??0)+(changed?1:0),total,deposit,payments,entries},gross,refunds,net,balance:total-net,depositRemaining:Math.max(0,deposit-net)};
}
