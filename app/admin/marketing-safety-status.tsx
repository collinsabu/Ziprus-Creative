import {communicationStaff} from "@/lib/creative-communication";
import {campaignDeliveryEnabled} from "@/lib/marketing-campaign-delivery";
import {marketingWebhookConfigured} from "@/lib/marketing-webhook-verification";
import {safetyRecords} from "@/lib/marketing-safety-checks";
import {MarketingSafetyPanel} from "./marketing-safety-panel";
export async function MarketingSafetyStatus(){
 const staff=await communicationStaff();if(!staff||staff.role!=="owner")return null;
 try{const r=await (await safetyRecords()).findOne({_id:"latest"});return <MarketingSafetyPanel enabled={!campaignDeliveryEnabled()&&marketingWebhookConfigured()} previous={r?{at:r.checkedAt.toISOString(),results:r.results,cleanup:r.cleanup}:undefined}/>;}catch{return <p role="alert">Safety diagnostic history unavailable.</p>;}
}
