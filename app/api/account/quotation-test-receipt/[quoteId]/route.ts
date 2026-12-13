import {customerQuotePilotData} from "@/lib/creative-stripe-test";
import {receiptPdf} from "@/lib/quotation-pilot-pdf";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const privateHeaders={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const money=(p:number)=>new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(p/100);
export async function GET(req:Request,{params}:{params:Promise<{quoteId:string}>}){
 const {quoteId}=await params,mode=new URL(req.url).searchParams.get("mode");
 if(!["deposit","balance"].includes(mode||""))return new Response("Not found",{status:404,headers:privateHeaders});
 const data=await customerQuotePilotData(quoteId),r=data?.receipts.rows.find(x=>x.mode===mode&&x.state==="matched");
 if(!data||data.receipts.state!=="ready"||!r)return new Response("Receipt not available",{status:404,headers:privateHeaders});
 if(new URL(req.url).searchParams.get("format")==="pdf"){
  try{return new Response(receiptPdf({reference:r.reference,quoteReference:data.reference,mode:r.mode,amount:r.amount,paidAt:r.paidAt,checkedAt:r.checkedAt}),{headers:{...privateHeaders,"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="'+r.reference.toLowerCase()+'.pdf"'}});}catch{return new Response("Receipt not available",{status:404,headers:privateHeaders});}
 }
 const text=["ZIPRUS CREATIVE","SIMULATED PAYMENT RECEIPT - INTERNAL TEST ONLY","Not an invoice, tax receipt, or evidence of real payment.","", "Receipt reference: "+r.reference,"Quotation: "+data.reference,"Payment: "+(r.mode==="deposit"?"Deposit":"Remaining balance"),"Original gross simulated payment: "+money(r.amount),"Currency: GBP","Confirmed (UTC): "+r.paidAt,"Last Stripe sandbox reconciliation (UTC): "+r.checkedAt,"Reported refunded amount at reconciliation: "+money(r.refunded??0),"","No real money was received. No billing or financial entries were created.","Refund information is point-in-time, not proof of settlement.","zipruscreative.co.uk"].join("\n");
 return new Response(text,{headers:{...privateHeaders,"Content-Type":"text/plain; charset=utf-8","Content-Disposition":'attachment; filename="'+r.reference.toLowerCase()+'.txt"'}});
}
