import {createHash} from "node:crypto";
import {commercialQuoteDraft,type CommercialQuoteDraft} from "./commercial-quotation-plan";
import {commercialBusiness} from "./commercial-business-details";
export type AgreementDraft={schema:1;policyVersion:string;quoteId:string;quoteReference:string;customerId:string;sourceKey:string;quoteRevision:number;title:string;scope:string;expiresAt:string;billing:CommercialQuoteDraft;business:{proprietor:string;tradingName:string;address:string;email:string;vatRegistered:false};termsText:string;preparedAt:string;preparedBy:string;digest:string};
type QuoteInput={_id:string;reference:string;customerId:string;sourceKey:string;revision:number;title:string;scope:string;expiresAt:Date;totalPence:number;status:string;commercialDraft?:CommercialQuoteDraft};
const uuid=(s:string)=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const validDate=(s:string)=>{const d=new Date(s);return Number.isFinite(d.getTime())&&d.toISOString()===s;};
const version=(s:string)=>/^draft-\d{4}-\d{2}-\d{2}-v[1-9]\d{0,3}$/.test(s)&&validDate(s.slice(6,16)+"T00:00:00.000Z");
const money=(p:number)=>Number.isSafeInteger(p)&&p>=0&&p<=999999999?(p/100).toFixed(2):"";
function normalBilling(b:CommercialQuoteDraft|undefined,total:number){
 if(!b||b.currency!=="GBP"||b.vatTreatment!=="not-registered")return null;
 const n=commercialQuoteDraft({customerType:b.customerType,supplyType:b.supplyType,subtotal:money(b.subtotalPence),delivery:money(b.deliveryPence),deposit:money(b.depositPence),deliveryTerms:b.deliveryTerms,paymentTerms:b.paymentTerms,cancellationTerms:b.cancellationTerms},total);
 return n&&n.balancePence===b.balancePence&&n.totalPence===b.totalPence?n:null;
}
// Canonical field order, not MongoDB field ordering.
function payload(a:Omit<AgreementDraft,"digest">){
 const b=a.billing;
 return JSON.stringify([a.schema,a.policyVersion,a.quoteId,a.quoteReference,a.customerId,a.sourceKey,a.quoteRevision,a.title,a.scope,a.expiresAt,[b.currency,b.vatTreatment,b.customerType,b.supplyType,b.subtotalPence,b.deliveryPence,b.totalPence,b.depositPence,b.balancePence,b.deliveryTerms,b.paymentTerms,b.cancellationTerms],[a.business.proprietor,a.business.tradingName,a.business.address,a.business.email,a.business.vatRegistered],a.termsText,a.preparedAt,a.preparedBy]);
}
const digest=(a:Omit<AgreementDraft,"digest">)=>createHash("sha256").update(payload(a)).digest("hex");
export function prepareAgreementDraft(q:QuoteInput,policyVersion:string,termsText:string,staffId:string,now:string):AgreementDraft|null{
 const billing=normalBilling(q.commercialDraft,q.totalPence),terms=termsText.trim();
 if(!billing||q.status!=="draft"||!uuid(q._id)||q.reference!=="ZC-Q-"+q._id.toUpperCase()||!q.customerId||!q.sourceKey||!Number.isSafeInteger(q.revision)||q.revision<1||q.revision>=Number.MAX_SAFE_INTEGER||!q.title||q.title.length>150||q.scope.length<5||q.scope.length>5000||!(q.expiresAt instanceof Date)||!Number.isFinite(q.expiresAt.getTime())||!validDate(now)||q.expiresAt.getTime()<=Date.parse(now)||!version(policyVersion)||terms.length<50||terms.length>20000||!staffId||staffId.length>254)return null;
 const {proprietor,tradingName,address,email,vatRegistered}=commercialBusiness;
 const a:Omit<AgreementDraft,"digest">={schema:1,policyVersion,quoteId:q._id,quoteReference:q.reference,customerId:q.customerId,sourceKey:q.sourceKey,quoteRevision:q.revision+1,title:q.title,scope:q.scope,expiresAt:q.expiresAt.toISOString(),billing,business:{proprietor,tradingName,address,email,vatRegistered},termsText:terms,preparedAt:now,preparedBy:staffId};
 return {...a,digest:digest(a)};
}
export function agreementDraftMatches(q:QuoteInput,a:AgreementDraft|undefined){
 try{
  if(!a||a.schema!==1||!version(a.policyVersion)||!validDate(a.preparedAt)||a.digest!==digest(a)||q.revision!==a.quoteRevision||q._id!==a.quoteId||q.reference!==a.quoteReference||q.customerId!==a.customerId||q.sourceKey!==a.sourceKey||q.title!==a.title||q.scope!==a.scope||q.expiresAt.toISOString()!==a.expiresAt)return false;
  const b=normalBilling(q.commercialDraft,q.totalPence),stored=normalBilling(a.billing,q.totalPence);
  return !!b&&!!stored&&JSON.stringify(b)===JSON.stringify(stored);
 }catch{return false;}
}
