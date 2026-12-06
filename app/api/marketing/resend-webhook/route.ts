import {handleMarketingWebhook} from "@/lib/marketing-webhook-handler";
import {applyMarketingEvent} from "@/lib/marketing-delivery-events";
export const runtime="nodejs";
export async function POST(req:Request){return handleMarketingWebhook(req,applyMarketingEvent);}
