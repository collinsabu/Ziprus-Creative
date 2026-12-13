export function customerReleaseAllowed(flags:{intake:boolean;worker:boolean;posting:boolean;checkout:boolean;scheduler:boolean;credential:boolean;released:boolean}){
 return flags.intake===true&&flags.worker===true&&flags.posting===true&&flags.checkout===true&&flags.scheduler===true&&flags.credential===true&&flags.released===true;
}
export function customerPaymentOption(total:number,deposit:number,paid:number,historyValid:boolean,unresolved:boolean,revision:number,quoteRevision:number){
 if(!historyValid||unresolved||![total,deposit,paid,revision,quoteRevision].every(Number.isSafeInteger)||total<30||deposit<0||deposit>total||paid<0||paid>total||revision<1||quoteRevision<1)return {state:"review" as const};
 if(paid===total)return {state:"complete" as const};
 const purpose=paid<deposit?"deposit" as const:"balance" as const,amountPence=purpose==="deposit"?deposit-paid:total-paid;
 return amountPence>=30&&amountPence<=99999999?{state:"ready" as const,purpose,amountPence,revision,quoteRevision}:{state:"review" as const};
}
