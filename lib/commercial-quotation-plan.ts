export type CommercialQuoteDraft={
 currency:"GBP";vatTreatment:"not-registered";customerType:"consumer"|"business";
 supplyType:"standard-goods"|"personalised-goods"|"services"|"digital-content"|"mixed";
 subtotalPence:number;deliveryPence:number;totalPence:number;depositPence:number;balancePence:number;
 deliveryTerms:string;paymentTerms:string;cancellationTerms:string;
};
type Input={customerType:string;supplyType:string;subtotal:string;delivery:string;deposit:string;deliveryTerms:string;paymentTerms:string;cancellationTerms:string};
const pence=(s:string)=>{if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))return null;const [whole,decimal=""]=s.split(".");const p=Number(whole)*100+Number(decimal.padEnd(2,"0"));return Number.isSafeInteger(p)?p:null;};
export function commercialQuoteDraft(i:Input,expectedTotal:number):CommercialQuoteDraft|null{
 const subtotal=pence(i.subtotal),delivery=pence(i.delivery),deposit=pence(i.deposit);
 const customerType=i.customerType,supplyType=i.supplyType;
 if(customerType!=="consumer"&&customerType!=="business")return null;
 if(supplyType!=="standard-goods"&&supplyType!=="personalised-goods"&&supplyType!=="services"&&supplyType!=="digital-content"&&supplyType!=="mixed")return null;
 if(subtotal===null||delivery===null||deposit===null||subtotal<1||!Number.isSafeInteger(expectedTotal)||expectedTotal!==subtotal+delivery||expectedTotal>999999999||deposit>expectedTotal)return null;
 const deliveryTerms=i.deliveryTerms.trim(),paymentTerms=i.paymentTerms.trim(),cancellationTerms=i.cancellationTerms.trim();
 if([deliveryTerms,paymentTerms,cancellationTerms].some(v=>v.length<5||v.length>2000))return null;
 return {currency:"GBP",vatTreatment:"not-registered",customerType,supplyType,subtotalPence:subtotal,deliveryPence:delivery,totalPence:expectedTotal,depositPence:deposit,balancePence:expectedTotal-deposit,deliveryTerms,paymentTerms,cancellationTerms};
}
// Until policy snapshots, explicit acceptance and durable confirmation are implemented, commercial drafts cannot be published.
export function commercialDraftModeAllowed(mode:string,existing:boolean,requested:boolean){return existing||requested?requested&&mode==="draft":mode==="draft"||mode==="publish";}
