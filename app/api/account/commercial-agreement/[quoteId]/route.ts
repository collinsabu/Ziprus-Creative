import {customerAcceptedAgreement} from "@/lib/commercial-contract-document";
export const runtime="nodejs";export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
export async function GET(_req:Request,{params}:{params:Promise<{quoteId:string}>}){
 const {quoteId}=await params,r=await customerAcceptedAgreement(quoteId);
 if(!r)return new Response("Agreement not available",{status:404,headers});
 return new Response(r.document,{headers:{...headers,"Content-Type":"text/plain; charset=utf-8","Content-Disposition":'attachment; filename="'+r.reference.toLowerCase()+'-agreement.txt"'}});
}
