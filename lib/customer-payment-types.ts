export type PaymentHistoryRow={key:string;date:string;amountPence:number;label:string};
export type PaymentSummary={state:"ready";totalPence:number;depositPence:number;paidPence:number;balancePence:number;depositRemainingPence:number;dueDate:string;history:PaymentHistoryRow[]}|{state:"preparing"|"review"|"cancelled"|"unavailable"};
