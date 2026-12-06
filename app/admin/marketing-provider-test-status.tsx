import {communicationStaff} from "@/lib/creative-communication";
import {providerTests,providerTestsEnabled} from "@/lib/marketing-provider-tests";
import {deliveryEventNames} from "@/lib/marketing-delivery-events";
import {MarketingProviderTestPanel} from "./marketing-provider-test-panel";
export async function MarketingProviderTestStatus(){
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")return null;
 try{
 const records=await (await providerTests()).find({}).sort({createdAt:-1}).limit(40).toArray();
 const rows=records.map(r=>({id:r._id,kind:r.kind,recipient:r.recipient,state:r.state,at:r.createdAt.toISOString(),providerId:r.providerId,events:deliveryEventNames.flatMap(kind=>r.events?.[kind]?[{kind,at:r.events[kind]!.toISOString()}]:[])}));
 return <MarketingProviderTestPanel enabled={providerTestsEnabled()} rows={rows}/>;
 }catch{return <p role="alert">Provider simulation records unavailable.</p>;}
}
