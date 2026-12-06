import "server-only";
import type {CampaignAttribution} from "@/lib/campaign-link-stats";
import type {FormNotification} from "@/lib/form-notification";
import {getDatabase} from "@/lib/mongodb";
export const ideaStatuses=["new","discussing","quoted","closed"] as const;
export type IdeaRequest={_id:string;reference:string;customerId?:string;linkedAt?:Date;linkedBy?:string;createdAt:Date;status:typeof ideaStatuses[number];customer:{name:string;email:string;phone:string};title:string;description:string;source:string;campaignAttribution?:CampaignAttribution;notification?:FormNotification;updatedAt?:Date;updatedBy?:string};
export async function ideaRequests(){return (await getDatabase()).collection<IdeaRequest>("idea_requests");}
