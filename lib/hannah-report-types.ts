export const reportsRoot="/admin?section=assistant&view=reports";
export type ReportKind="daily"|"weekly";
export const reportQuestions=[{id:"report-daily",label:"What does our latest daily executive briefing say?"},{id:"report-weekly",label:"What does our latest weekly business performance report say?"},{id:"report-priorities",label:"What management priorities were recommended in our latest daily briefing?"}] as const;
export type ReportQuestion=typeof reportQuestions[number]["id"];
export function isReportQuestion(q:string):q is ReportQuestion{return reportQuestions.some(v=>v.id===q);}
export function reportPeriod(today:string,kind:ReportKind){
 const date=new Date(today+"T12:00:00Z"),shift=(n:number)=>new Date(date.getTime()+n*86400000).toISOString().slice(0,10);
 if(kind==="daily")return {from:shift(-1),to:shift(-1)};
 const sinceMonday=(date.getUTCDay()+6)%7;
 return {from:shift(-sinceMonday-7),to:shift(-sinceMonday-1)};
}
