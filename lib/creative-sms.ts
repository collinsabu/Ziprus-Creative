import "server-only";
import {getDatabase} from "@/lib/mongodb";
export const smsPurposes=["marketing","service-template"] as const;
export const smsTemplates=[{name:"Order acknowledgement",body:"Ziprus Creative: Thank you for your order request. We will contact you to confirm the details."},{name:"Quotation follow-up",body:"Ziprus Creative: We are checking whether you need any assistance with your requested quotation."},{name:"Artwork reminder",body:"Ziprus Creative: Your artwork may require your review. Please check your customer account or contact us."},{name:"Delivery update",body:"Ziprus Creative: Please contact us for the latest update on your order delivery."}] as const;
export type SmsPlan={_id:string;name:string;body:string;purpose:typeof smsPurposes[number];plannedDate:string;status:"draft"|"planned"|"archived";revision:number;createdAt:Date;updatedAt:Date;updatedBy:string};
export async function smsPlans(){return (await getDatabase()).collection<SmsPlan>("creative_sms_plans");}
export type SmsSuppression={_id:string;recordedAt:Date;recordedBy:string;reason:string};
export async function smsSuppressions(){return (await getDatabase()).collection<SmsSuppression>("creative_sms_suppressions");}
