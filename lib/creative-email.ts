import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {ideaRequests} from "@/lib/idea-requests";
import {orderRequests} from "@/lib/order-requests";
import {validProjectId} from "@/lib/customer-projects";
export type EmailEntry={id:string;kind:"received-manually"|"sent-manually"|"note";body:string;at:Date;by:string};
export type EmailConversation={_id:string;sourceKey?:string;sourceReference?:string;email:string;name:string;subject:string;status:"open"|"waiting"|"closed";draft:string;entries:EmailEntry[];revision:number;createdAt:Date;updatedAt:Date;updatedBy:string};
export async function emailConversations(){return (await getDatabase()).collection<EmailConversation>("creative_email_conversations");}
export function validEmail(value:string){return value.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);}
export async function emailSource(key:string){const [kind,id]=key.split(":");if(!validProjectId(id||"")||!["order","idea"].includes(kind)||key!==kind+":"+id)return null;
 const row=kind==="order"?await (await orderRequests()).findOne({_id:id}):await (await ideaRequests()).findOne({_id:id});
 if(!row||!validEmail(row.customer.email))return null;
 return {key,reference:row.reference,email:row.customer.email.toLowerCase(),name:row.customer.name,subject:("items" in row?row.items.map(i=>i.name).join(", "):row.title).slice(0,180)||"Customer request"};
}
export function emailSourceHref(key:string){const [kind,id]=key.split(":");return validProjectId(id||"")&&["order","idea"].includes(kind)&&key===kind+":"+id?"/admin?section="+(kind==="order"?"orders":"ideas")+"&request="+encodeURIComponent(id):null;}
