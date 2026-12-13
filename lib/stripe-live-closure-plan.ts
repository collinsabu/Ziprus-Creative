export function closurePlan(input:{mode:string;approved:boolean;locked:boolean;closed:boolean;reservation:boolean;unresolved:boolean;tasksDone:boolean;historyValid:boolean;total:number;paid:number;financialEntries:number;settled:number;expired:number;notices:number;bindings:number}):"complete"|"withdraw"|"review"{
 const b=input;
 if(!b.approved||!b.locked||b.closed||b.reservation||b.unresolved||![b.total,b.paid,b.financialEntries,b.settled,b.expired,b.notices,b.bindings].every(n=>Number.isSafeInteger(n)&&n>=0)||b.total<30)return "review";
 if(b.mode==="complete")return b.tasksDone&&b.historyValid&&b.paid===b.total&&b.settled>0&&b.financialEntries===b.settled&&b.bindings===b.settled?"complete":"review";
 if(b.mode==="withdraw")return b.historyValid&&b.paid===0&&b.financialEntries===0&&b.settled===0&&b.expired===0&&b.notices===0&&b.bindings===0?"withdraw":"review";
 return "review";
}
