type PilotReceiptInput={id:string;mode:string;amount:number;confirmed:boolean;sameRevision:boolean;paidAt:string;check?:{state:string;refunded:number|null;checkedAt:string}};
export type PilotReceipt={reference:string;mode:"deposit"|"balance";amount:number;paidAt:string;state:"unchecked"|"matched"|"part-refunded"|"refunded"|"review";refunded:number|null;checkedAt:string};
const validDate=(v:string)=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T/.test(v)&&Number.isFinite(Date.parse(v));
const validMoney=(v:number)=>Number.isSafeInteger(v)&&v>=30&&v<=99999999;
export function pilotReceiptProjection(total:number,deposit:number,rows:PilotReceiptInput[],hasActualPayments:boolean){
 const blocked={state:"review" as const,rows:[] as PilotReceipt[],gross:null,net:null,remaining:null};
 if(hasActualPayments||!validMoney(total)||!validMoney(deposit)||!validMoney(total-deposit)||rows.length>2||rows.some(r=>!r.sameRevision||!(/^[a-f0-9]{64}$/).test(r.id)||!["deposit","balance"].includes(r.mode)||r.amount!==(r.mode==="deposit"?deposit:total-deposit))||new Set(rows.map(r=>r.mode)).size!==rows.length||new Set(rows.map(r=>r.id)).size!==rows.length)return blocked;
 if(rows.some(r=>r.mode==="balance")&&!rows.some(r=>r.mode==="deposit"&&r.confirmed))return blocked;
 const receipts:PilotReceipt[]=[];
 for(const r of rows){
  if(!r.confirmed)continue;
  if(!validDate(r.paidAt))return blocked;
  let state:PilotReceipt["state"]="unchecked",refunded:number|null=null,checkedAt="";
  if(r.check){
   const c=r.check;
   state="review";
   if(validDate(c.checkedAt)&&Date.parse(c.checkedAt)>=Date.parse(r.paidAt)&&typeof c.refunded==="number"&&Number.isSafeInteger(c.refunded)&&c.refunded>=0&&c.refunded<=r.amount){
    if(c.state==="matched"&&c.refunded===0||c.state==="part-refunded"&&c.refunded>0&&c.refunded<r.amount||c.state==="refunded"&&c.refunded===r.amount){
     state=c.state;refunded=c.refunded;checkedAt=c.checkedAt;
    }
   }
  }
  receipts.push({reference:"TEST-"+r.id.slice(0,16).toUpperCase(),mode:r.mode==="deposit"?"deposit":"balance",amount:r.amount,paidAt:r.paidAt,state,refunded,checkedAt});
 }
 receipts.sort((a,b)=>a.mode===b.mode?0:a.mode==="deposit"?-1:1);
 const gross=receipts.reduce((n,r)=>n+r.amount,0),net=receipts.every(r=>r.refunded!==null)?receipts.reduce((n,r)=>n+r.amount-(r.refunded??0),0):null;
 return {state:"ready" as const,rows:receipts,gross,net,remaining:total-gross};
}
