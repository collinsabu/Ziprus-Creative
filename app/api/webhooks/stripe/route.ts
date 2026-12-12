import {receiveStripeTestWebhook} from "@/lib/creative-stripe-test";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const headers={"Cache-Control":"no-store"};
export async function POST(req:Request){
 const signature=req.headers.get("stripe-signature")||"";
 if(!signature)return Response.json({status:"missing-signature"},{status:400,headers});
 const length=Number(req.headers.get("content-length")||0);
 if(length>1024*1024)return Response.json({status:"too-large"},{status:413,headers});
 try{
  if(!req.body)return Response.json({status:"missing-body"},{status:400,headers});
  const reader=req.body.getReader(),parts:Uint8Array[]=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024*1024){await reader.cancel();return Response.json({status:"too-large"},{status:413,headers});}parts.push(value);}
  const raw=Buffer.concat(parts);
  const result=await receiveStripeTestWebhook(raw,signature);
  return Response.json({status:result.status},{status:result.http,headers});
 }catch{return Response.json({status:"retry"},{status:503,headers});}
}
