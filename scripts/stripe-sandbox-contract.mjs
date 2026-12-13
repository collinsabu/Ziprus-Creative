import {pathToFileURL} from "node:url";
const valid=(v,p)=>typeof v==="string"&&v.startsWith(p)&&v.length>p.length&&/^[A-Za-z0-9_]{1,240}$/.test(v);
const requireCheck=(condition,label)=>{if(!condition)throw Error(label);};
export function validateSandboxEvidence({accountId,eventId,reference,amount,account,event,session,intent,charge,refundList}){
 requireCheck(valid(accountId,"acct_")&&valid(eventId,"evt_")&&/^[a-f0-9]{64}$/.test(reference)&&Number.isSafeInteger(amount)&&amount>=30,"Fixture identity");
 requireCheck(account?.object==="account"&&account.id===accountId,"Account mismatch");
 const snap=event?.data?.object;
 requireCheck(event?.object==="event"&&event.id===eventId&&event.livemode===false&&event.type==="checkout.session.completed"&&Number.isSafeInteger(event.created)&&event.created>0&&(event.account==null||event.account===accountId)&&event.context==null,"Sandbox event mismatch");
 const sessionOk=s=>s?.object==="checkout.session"&&valid(s.id,"cs_test_")&&s.livemode===false&&s.mode==="payment"&&s.status==="complete"&&s.payment_status==="paid"&&s.currency==="gbp"&&s.amount_total===amount&&s.client_reference_id===reference&&valid(s.payment_intent,"pi_");
 requireCheck(sessionOk(snap)&&sessionOk(session)&&snap.id===session.id&&snap.payment_intent===session.payment_intent,"Checkout session mismatch");
 requireCheck(intent?.object==="payment_intent"&&intent.id===session.payment_intent&&intent.livemode===false&&intent.status==="succeeded"&&intent.currency==="gbp"&&intent.amount===amount&&intent.amount_received===amount&&valid(intent.latest_charge,"ch_"),"Payment intent mismatch");
 requireCheck(charge?.object==="charge"&&charge.id===intent.latest_charge&&charge.livemode===false&&charge.payment_intent===intent.id&&charge.status==="succeeded"&&charge.currency==="gbp"&&charge.paid===true&&charge.captured===true&&charge.disputed===false&&charge.amount===amount&&charge.amount_captured===amount&&Number.isSafeInteger(charge.created)&&charge.created>0&&Number.isSafeInteger(charge.amount_refunded)&&charge.amount_refunded>=0&&charge.amount_refunded<=amount,"Charge mismatch or dispute");
 requireCheck(refundList?.object==="list"&&refundList.has_more===false&&Array.isArray(refundList.data)&&refundList.data.length<=100,"Refund list incomplete");
 const successful=[];
 for(const r of refundList.data){
  requireCheck(r?.object==="refund"&&valid(r.id,"re_")&&r.charge===charge.id&&r.payment_intent===intent.id&&r.currency==="gbp"&&Number.isSafeInteger(r.amount)&&r.amount>0&&Number.isSafeInteger(r.created)&&r.created>0&&(r.livemode===undefined||r.livemode===false),"Refund identity mismatch");
  if(["failed","canceled"].includes(r.status))continue;
  requireCheck(r.status==="succeeded","Refund pending or unknown");successful.push(r);
 }
 requireCheck(new Set(successful.map(r=>r.id)).size===successful.length&&successful.reduce((sum,r)=>sum+r.amount,0)===charge.amount_refunded,"Refund total mismatch");
 return {status:"verified sandbox evidence",currency:"GBP",amountPence:amount,refundedPence:charge.amount_refunded,netPence:amount-charge.amount_refunded,successfulRefunds:successful.length,eventApiVersion:typeof event.api_version==="string"?event.api_version:"not specified",reservationMetadataPresent:typeof session.metadata?.reservation_id==="string"};
}
export async function verifyExistingSandbox({key,accountId,eventId,reference,amount},transport=fetch){
 requireCheck(/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key||""),"Only a Stripe sandbox test key is accepted");
 requireCheck(valid(accountId,"acct_")&&valid(eventId,"evt_")&&/^[a-f0-9]{64}$/.test(reference)&&Number.isSafeInteger(amount)&&amount>=30,"Provide expected account, event, existing pilot reference and amount");
 const read=async path=>{
  const r=await transport("https://api.stripe.com/v1/"+path,{method:"GET",headers:{Authorization:"Bearer "+key},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error("Stripe read failed: HTTP "+r.status);
  return r.json();
 };
 const account=await read("account");requireCheck(account?.object==="account"&&account.id===accountId,"Account mismatch");
 const event=await read("events/"+encodeURIComponent(eventId)),snap=event?.data?.object;
 requireCheck(event?.id===eventId&&event.livemode===false&&event.type==="checkout.session.completed"&&valid(snap?.id,"cs_test_")&&snap.livemode===false&&snap.client_reference_id===reference&&snap.amount_total===amount,"Unexpected sandbox event");
 const session=await read("checkout/sessions/"+encodeURIComponent(snap.id));
 requireCheck(session?.id===snap.id&&session.livemode===false&&valid(session.payment_intent,"pi_"),"Unexpected session");
 const intent=await read("payment_intents/"+encodeURIComponent(session.payment_intent));requireCheck(intent?.id===session.payment_intent&&intent.livemode===false&&valid(intent.latest_charge,"ch_"),"Unexpected intent");
 const charge=await read("charges/"+encodeURIComponent(intent.latest_charge));requireCheck(charge?.id===intent.latest_charge&&charge.livemode===false,"Unexpected charge");
 const refundList=await read("refunds?"+new URLSearchParams({charge:charge.id,limit:"100"}));
 return validateSandboxEvidence({accountId,eventId,reference,amount,account,event,session,intent,charge,refundList});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [accountId,eventId,reference,pence]=process.argv.slice(2);
 try{const result=await verifyExistingSandbox({key:process.env.ZC_STRIPE_CONTRACT_TEST_KEY,accountId,eventId,reference,amount:Number(pence)});console.log(JSON.stringify(result,null,2));}
 catch(e){console.error("Sandbox contract not verified:",e instanceof Error&&/^[A-Za-z0-9 :;,.-]{1,180}$/.test(e.message)?e.message:"Provider request unavailable");process.exitCode=1;}
}
