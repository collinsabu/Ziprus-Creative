import "server-only";
import type {CreditNoteDraft} from "@/lib/commercial-credit-note-plan";
import type {IssuedInvoice} from "@/lib/commercial-invoice-issue-plan";
import type {InvoiceDraft} from "@/lib/commercial-invoice-plan";
import type {ContractConfirmation} from "@/lib/commercial-confirmation-plan";
import type {AgreementPublication,AgreementDecision} from "@/lib/commercial-contract-plan";
import type {AgreementDraft} from "@/lib/commercial-agreement-plan";
import type {CommercialQuoteDraft} from "@/lib/commercial-quotation-plan";
import {getDatabase} from "@/lib/mongodb";
import {orderRequests} from "@/lib/order-requests";
import {ideaRequests} from "@/lib/idea-requests";
import {currentStaff} from "@/lib/cms-auth";
import {canManageOrders} from "@/lib/order-requests";
import {customers} from "@/lib/customer-auth";
export type SourceKind="order"|"idea";
export type ProjectSource={key:string;customerId:string;reference:string;title:string;customerName:string};
export type QuoteStatus="draft"|"awaiting"|"accepted"|"declined"|"withdrawn";
export type Quote={_id:string;customerId:string;reference:string;sourceKey:string;sourceReference:string;title:string;scope:string;totalPence:number;expiresAt:Date;status:QuoteStatus;revision:number;createdAt:Date;updatedAt:Date;updatedBy:string;respondedAt?:Date;response?:string;commercialDraft?:CommercialQuoteDraft;commercialAgreement?:AgreementDraft;commercialPublication?:AgreementPublication;commercialDecision?:AgreementDecision;commercialConfirmation?:ContractConfirmation;commercialInvoiceDraft?:InvoiceDraft;commercialIssuedInvoice?:IssuedInvoice;commercialCreditDraft?:CreditNoteDraft};
export type ProofStatus="awaiting"|"approved"|"changes"|"withdrawn";
export type Proof={_id:string;customerId:string;sourceKey:string;sourceReference:string;title:string;notes:string;version:number;status:ProofStatus;mime:"image/jpeg"|"image/png";data:string;checksum:string;createdAt:Date;updatedAt:Date;updatedBy:string;respondedAt?:Date;response?:string;history:{version:number;checksum:string;status:ProofStatus;response:string;respondedAt?:Date}[]};
export type ProofSummary=Omit<Proof,"data">;
export async function quotations(){return (await getDatabase()).collection<Quote>("customer_quotations");}
export async function proofs(){return (await getDatabase()).collection<Proof>("customer_design_proofs");}
export async function salesStaff(){const u=await currentStaff();return canManageOrders(u)?u:null;}
export async function resolveSource(key:string):Promise<ProjectSource|null>{const [kind,id]=key.split(":");if(!/^[a-f0-9-]{36}$/i.test(id||"")||!["order","idea"].includes(kind)||key!==kind+":"+id)return null;const row=kind==="order"?await (await orderRequests()).findOne({_id:id}):await (await ideaRequests()).findOne({_id:id,source:{$ne:"contact"}});if(!row?.customerId)return null;const user=await (await customers()).findOne({_id:row.customerId,verified:true},{projection:{_id:1}});if(!user)return null;return {key,customerId:row.customerId,reference:row.reference,customerName:row.customer.name,title:"items" in row?row.items.map(i=>i.name).join(", ").slice(0,150):row.title};}
export async function listSources():Promise<ProjectSource[]>{const [o,i]=await Promise.all([(await orderRequests()).find({customerId:{$type:"string"}}).sort({createdAt:-1}).limit(100).toArray(),(await ideaRequests()).find({customerId:{$type:"string"},source:{$ne:"contact"}}).sort({createdAt:-1}).limit(100).toArray()]);return [...o.filter(v=>v.customerId).map(v=>({key:"order:"+v._id,customerId:v.customerId!,reference:v.reference,customerName:v.customer.name,title:v.items.map(i=>i.name).join(", ").slice(0,150)})),...i.filter(v=>v.customerId).map(v=>({key:"idea:"+v._id,customerId:v.customerId!,reference:v.reference,customerName:v.customer.name,title:v.title}))];}
export const quoteLabels:Record<QuoteStatus,string>={draft:"Draft",awaiting:"Awaiting response",accepted:"Accepted",declined:"Declined",withdrawn:"Withdrawn"};
export const proofLabels:Record<ProofStatus,string>={awaiting:"Awaiting approval",approved:"Approved",changes:"Changes requested",withdrawn:"Withdrawn"};
export const gbp=(p:number)=>new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(p/100);
export const validProjectId=(id:string)=>/^[a-f0-9-]{36}$/i.test(id);
export function parsePence(s:string){if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))return null;const [a,b=""]=s.split(".");const n=Number(a)*100+Number(b.padEnd(2,"0"));return Number.isSafeInteger(n)&&n>0?n:null;}
export const quoteIsOpen=(q:Quote)=>q.status==="awaiting"&&q.expiresAt.getTime()>Date.now();
