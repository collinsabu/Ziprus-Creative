export const taskStatuses=["open","in-progress","blocked","completed","cancelled"] as const;
export type TaskStatus=typeof taskStatuses[number];
export const taskPriorities=["high","normal","low"] as const;
export type TaskPriority=typeof taskPriorities[number];
export const taskAreas={management:"Management",sales:"Sales & customers",marketing:"Marketing",seo:"SEO & website",operations:"Operations",finance:"Finance"} as const;
export type TaskArea=keyof typeof taskAreas;
export const taskAreaLinks:Record<TaskArea,string>={management:"/admin?section=assistant",sales:"/admin?section=communication&view=inbox",marketing:"/admin?section=communication&view=overview&kind=performance",seo:"/admin?section=communication&view=seo&kind=hannah-actions",operations:"/admin?section=jobs",finance:"/admin?section=finance"};
export const taskStatusLabels:Record<TaskStatus,string>={open:"To do","in-progress":"In progress",blocked:"Blocked",completed:"Completed",cancelled:"Cancelled"};
export const taskRoot="/admin?section=assistant&view=tasks";
export const taskQuestions=[{id:"tasks-open",label:"What management tasks are outstanding?"},{id:"tasks-today",label:"Which management tasks are due today?"},{id:"tasks-overdue",label:"Which management tasks are overdue?"},{id:"tasks-week",label:"Which management tasks are due over the next seven days?"},{id:"tasks-blocked",label:"Which management tasks are blocked?"},{id:"tasks-completed",label:"Which management tasks were completed in the last seven days?"},{id:"tasks-objectives",label:"What is the progress of tasks linked to our business objectives?"}] as const;
export type TaskQuestion=typeof taskQuestions[number]["id"];
export function isTaskQuestion(q:string):q is TaskQuestion{return taskQuestions.some(v=>v.id===q);}
