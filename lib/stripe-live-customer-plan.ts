export function customerReleaseAllowed(flags:{intake:boolean;worker:boolean;posting:boolean;checkout:boolean;scheduler:boolean;credential:boolean;released:boolean;commercialPolicy:boolean}){
 return flags.intake===true&&flags.worker===true&&flags.posting===true&&flags.checkout===true&&flags.scheduler===true&&flags.credential===true&&flags.released===true&&flags.commercialPolicy===true;
}
export function customerPaymentOption(total:number,deposit:number,paid:number,historyValid:boolean,unresolved:boolean,revision:number,quoteRevision:number){
 if(!historyValid||unresolved||![total,deposit,paid,revision,quoteRevision].every(Number.isSafeInteger)||total<30||deposit<0||deposit>total||paid<0||paid>total||revision<1||quoteRevision<1)return {state:"review" as const};
 if(paid===total)return {state:"complete" as const};
 const purpose=paid<deposit?"deposit" as const:"balance" as const,amountPence=purpose==="deposit"?deposit-paid:total-paid;
 return amountPence>=30&&amountPence<=99999999?{state:"ready" as const,purpose,amountPence,revision,quoteRevision}:{state:"review" as const};
}

// A deliberately narrow initial commercial release. Configuration is not proof of legal compliance.
export function initialCommercialPolicyAllowed(vatStatus:string|undefined,approvedVersion:string|undefined){
 if(vatStatus!=="not-registered"||!approvedVersion||!/^\d{4}-\d{2}-\d{2}-v[1-9]\d{0,3}$/.test(approvedVersion))return false;
 const day=approvedVersion.slice(0,10),parsed=new Date(day+"T00:00:00Z");
 return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===day;
}

// Only active, recognised job states allow a new or resumed customer checkout.
export const payableJobStatuses=["planned","in-progress","awaiting-approval","ready"] as const;
export function payableJobStatus(status:unknown){return payableJobStatuses.some(v=>v===status);}
