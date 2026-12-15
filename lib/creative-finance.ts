import "server-only";
import type {InstalmentRelease} from "@/lib/commercial-instalment-release-plan";
import type {ContractBillingBinding} from "@/lib/commercial-finance-binding-plan";
import type {LiveMailNotice} from "@/lib/stripe-live-mail-plan";
import type {ExpiredCheckout} from "@/lib/stripe-live-expiry-plan";
import type {SettledCheckout} from "@/lib/stripe-live-settlement-plan";
import type {CheckoutReservation} from "@/lib/stripe-live-reservation-plan";
import {getDatabase} from "@/lib/mongodb";
import {currentStaff,type Staff} from "@/lib/cms-auth";
export const paymentMethods=["Bank transfer","Card (external)","Cash","Other"] as const;
export const expenseKinds=["Delivery","Materials (not supplier procurement)","Software & licences","Freelance services (not supplier procurement)","Other direct costs"] as const;
export type FinanceEntry={id:string;kind:"payment"|"expense"|"refund";amountPence:number;date:string;category:string;reference:string;notes:string;createdAt:Date;createdBy:string;voidedAt?:Date;voidedBy?:string;voidReason?:string;stripeLive?:{accountId:string;intentId:string;chargeId:string;refundId?:string}};
export type JobFinance={_id:string;reference:string;quoteReference:string;totalPence:number;depositPence:number;dueDate:string;notes:string;entries:FinanceEntry[];contractBilling?:ContractBillingBinding;stripeLiveLock?:{accountId:string;customerId:string;quoteRevision:number;approvedBy?:string;approvedAt?:Date;approvedTotalPence?:number;agreementDigest?:string;approvedDepositPence?:number};stripeLiveReservation?:CheckoutReservation;stripeLiveInstalmentRelease?:InstalmentRelease;stripeLiveSettled?:SettledCheckout[];stripeLiveMail?:LiveMailNotice[];stripeLiveExpired?:ExpiredCheckout[];stripeLiveClosureHistory?:{mode:"complete"|"withdraw";by:string;at:Date;reason:string;financeRevision:number;jobRevision:number}[];revision:number;createdAt:Date;updatedAt:Date;updatedBy:string};
export const canManageFinance=(s:Staff|null)=>!!s&&!s.mustChange&&["owner","manager"].includes(s.role);
export async function financeStaff(){const s=await currentStaff();return canManageFinance(s)?s:null;}
export async function jobFinances(){return (await getDatabase()).collection<JobFinance>("creative_job_finances");}
export function amountPence(s:string){if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))return null;const [a,b=""]=s.split(".");const n=Number(a)*100+Number(b.padEnd(2,"0"));return Number.isSafeInteger(n)?n:null;}
export function financeTotals(f:JobFinance){const active=f.entries.filter(e=>!e.voidedAt);const gross=active.filter(e=>e.kind==="payment").reduce((n,e)=>n+e.amountPence,0);const refunded=active.filter(e=>e.kind==="refund").reduce((n,e)=>n+e.amountPence,0);const paid=gross-refunded;const expense=active.filter(e=>e.kind==="expense").reduce((n,e)=>n+e.amountPence,0);return {paid,gross,refunded,expense,balance:f.totalPence-paid,depositRemaining:Math.max(0,f.depositPence-paid)};}
export function ukToday(){const p=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const g=(k:string)=>p.find(v=>v.type===k)?.value||"";return g("year")+"-"+g("month")+"-"+g("day");}
