type LedgerInput={id:string;mode:string;amount:number;refunded:number;state:string;eligible:boolean;confirmed:boolean};
export function ledgerPreview(total:number,deposit:number,rows:LedgerInput[],hasActualPayments:boolean){
 const blocked={state:"review",entries:[],gross:null,refunds:null,net:null,balance:null,depositRemaining:null};
 if(hasActualPayments||!Number.isSafeInteger(total)||total<=0||total>99999999||!Number.isSafeInteger(deposit)||deposit<0||deposit>total||rows.length>2||new Set(rows.map(r=>r.id)).size!==rows.length||new Set(rows.map(r=>r.mode)).size!==rows.length)return blocked;
 if(rows.some(r=>!r.eligible||!r.confirmed||!["deposit","balance"].includes(r.mode)||!(/^[a-f0-9]{64}$/).test(r.id)||!Number.isSafeInteger(r.amount)||r.amount<30||r.amount!==(r.mode==="deposit"?deposit:total-deposit)||!Number.isSafeInteger(r.refunded)||r.refunded<0||r.refunded>r.amount||!["matched","part-refunded","refunded"].includes(r.state)||r.state==="matched"&&r.refunded!==0||r.state==="part-refunded"&&(r.refunded<=0||r.refunded>=r.amount)||r.state==="refunded"&&r.refunded!==r.amount))return blocked;
 if(rows.some(r=>r.mode==="balance")&&!rows.some(r=>r.mode==="deposit"))return blocked;
 const entries=rows.flatMap(r=>[{key:r.id+":payment",reference:"TEST-"+r.id.slice(0,16).toUpperCase(),kind:"payment",amount:r.amount,mode:r.mode},...(r.refunded>0?[{key:r.id+":refund-snapshot",reference:"TEST-"+r.id.slice(0,16).toUpperCase(),kind:"refund",amount:-r.refunded,mode:r.mode}]:[])]);
 const gross=rows.reduce((n,r)=>n+r.amount,0),refunds=rows.reduce((n,r)=>n+r.refunded,0),net=gross-refunds;
 if(gross>total||net<0)return blocked;
 return {state:"ready",entries,gross,refunds,net,balance:total-net,depositRemaining:Math.max(0,deposit-net)};
}
