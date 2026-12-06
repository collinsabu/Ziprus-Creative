import "server-only";
import type {CampaignAttribution} from "@/lib/campaign-link-stats";
import type {FormNotification} from "@/lib/form-notification";
import {getDatabase} from "@/lib/mongodb";
import type {Staff} from "@/lib/cms-auth";
export type OrderRequest={_id:string;reference:string;customerId?:string;linkedAt?:Date;linkedBy?:string;createdAt:Date;status:"new"|"contacted"|"confirmed"|"closed";customer:{name:string;email:string;phone:string;organisation:string};instructions:string;items:{id:string;name:string;description?:string;imageUrl?:string;quantity:number;design:string;printType:string;colour:string;pricePence:number|null;pricing:string}[];campaignAttribution?:CampaignAttribution;notification?:FormNotification;updatedAt?:Date;updatedBy?:string};
export async function orderRequests(){return (await getDatabase()).collection<OrderRequest>("order_requests");}
export function canManageOrders(user:Staff|null){return Boolean(user&&!user.mustChange&&["owner","manager","sales"].includes(user.role));}
