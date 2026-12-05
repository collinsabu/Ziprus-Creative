import "server-only";
import type {Filter} from "mongodb";
import {getDatabase} from "@/lib/mongodb";
import {ideaRequests} from "@/lib/idea-requests";
import {orderRequests} from "@/lib/order-requests";
import {validProjectId} from "@/lib/customer-projects";
export type EmailEntry={id:string;kind:"received-manually"|"sent-manually"|"note";body:string;at:Date;by:string};
export const conversationChannels=["email","whatsapp","messenger","instagram-direct","sms"] as const;
export type ConversationChannel=typeof conversationChannels[number];
export const conversationLabels:Record<ConversationChannel,string>={email:"Sales email",whatsapp:"WhatsApp Business",messenger:"Messenger","instagram-direct":"Instagram Direct",sms:"SMS"};
export type EmailConversation={_id:string;channel?:ConversationChannel;contactAddress?:string;sourceKey?:string;sourceReference?:string;liveMailReference?:{account:"info"|"sales";folder:"inbox";uid:number;validity:string};email:string;name:string;subject:string;status:"open"|"waiting"|"closed";draft:string;followUpDate?:string;followUpNote?:string;entries:EmailEntry[];revision:number;createdAt:Date;updatedAt:Date;updatedBy:string};
export async function emailConversations(){return (await getDatabase()).collection<EmailConversation>("creative_email_conversations");}
export function conversationChannel(value:unknown):ConversationChannel|null{return typeof value==="string"&&conversationChannels.some(c=>c===value)?value as ConversationChannel:null;}
export function channelFilter(channel:ConversationChannel|null):Filter<EmailConversation>{return channel==="email"?{$or:[{channel:"email"},{channel:{$exists:false}}]}:channel?{channel}:{};}
export function conversationAddress(record:Pick<EmailConversation,"channel"|"email"|"contactAddress">){return record.channel&&record.channel!=="email"?record.contactAddress||"Unknown contact":record.email;}
export function normaliseAddress(channel:ConversationChannel,value:string){const s=value.trim();if(channel==="email")return validEmail(s)?s.toLowerCase():"";if(channel==="whatsapp"||channel==="sms"){const n=s.replace(/[ ()-]/g,"");return /^\+[1-9][0-9]{7,14}$/.test(n)?n:"";}return /^[a-zA-Z0-9@._-]{1,100}$/.test(s)?s:"";}
export function validEmail(value:string){return value.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);}
export async function emailSource(key:string){const [kind,id]=key.split(":");if(!validProjectId(id||"")||!["order","idea"].includes(kind)||key!==kind+":"+id)return null;
 const row=kind==="order"?await (await orderRequests()).findOne({_id:id}):await (await ideaRequests()).findOne({_id:id});
 if(!row)return null;
 return {key,reference:row.reference,email:row.customer.email.toLowerCase(),phone:row.customer.phone||"",name:row.customer.name,subject:("items" in row?row.items.map(i=>i.name).join(", "):row.title).slice(0,180)||"Customer request"};
}
export function emailSourceHref(key:string){const [kind,id]=key.split(":");return validProjectId(id||"")&&["order","idea"].includes(kind)&&key===kind+":"+id?"/admin?section="+(kind==="order"?"orders":"ideas")+"&request="+encodeURIComponent(id):null;}
