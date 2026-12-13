import {customerCommercialReceipts} from "@/lib/creative-stripe-live-receipts";
import {commercialReceiptPdf} from "@/lib/stripe-live-receipt-document";
export const runtime="nodejs";export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
export async function GET(req:Request,{params}:{params:Promise<{quoteId:string}>}){
 const {quoteId}=await params,mode=new URL(req.url).searchParams.get("mode");
 if(!["deposit","balance"].includes(mode||""))return new Response("Receipt not available",{status:404,headers});
 const r=(await customerCommercialReceipts(quoteId)).find(x=>x.purpose===mode);
 if(!r)return new Response("Receipt not available",{status:404,headers});
 try{return new Response(commercialReceiptPdf(r),{headers:{...headers,"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="'+r.reference.toLowerCase()+'.pdf"'}});}catch{return new Response("Receipt not available",{status:404,headers});}
}
