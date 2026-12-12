import {createHmac,timingSafeEqual} from "node:crypto";
export function validStripeSignature(raw:Uint8Array,header:string,secret:string,nowSeconds=Math.floor(Date.now()/1000)){
 if(!secret.startsWith("whsec_")||!header||header.length>4096)return false;
 const fields=header.split(",").map(v=>v.trim().split("="));
 const timestamps=fields.filter(v=>v[0]==="t");
 if(timestamps.length!==1||timestamps[0].length!==2||!/^\d{1,12}$/.test(timestamps[0][1]))return false;
 const ts=Number(timestamps[0][1]);
 if(!Number.isSafeInteger(ts)||Math.abs(nowSeconds-ts)>300)return false;
 const expected=createHmac("sha256",secret).update(timestamps[0][1]+".").update(raw).digest();
 return fields.some(v=>v[0]==="v1"&&v.length===2&&/^[a-fA-F0-9]{64}$/.test(v[1])&&timingSafeEqual(expected,Buffer.from(v[1],"hex")));
}
