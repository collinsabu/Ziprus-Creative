type Scope={enabled:boolean;production:boolean;sandbox:boolean;webhook:boolean;customerId:string;quoteId:string};
type Account={_id:string;email:string;verified:boolean};
export function pilotAccountAllowed(scope:Scope,account:Account|null,requestedQuote:string){
 return scope.enabled&&scope.production&&scope.sandbox&&scope.webhook&&!!scope.customerId&&!!scope.quoteId&&!!account&&account.verified===true&&account._id===scope.customerId&&account.email===scope.customerId&&requestedQuote===scope.quoteId;
}
export function pilotEffectKind(eventType:string):"payment"|"refund"|null{
 if(["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(eventType))return "payment";
 if(["charge.refunded","refund.created","refund.updated","refund.failed"].includes(eventType))return "refund";
 return null;
}
