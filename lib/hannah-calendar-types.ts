export const calendarRoot="/admin?section=assistant&view=calendar";
export const reminderRoot="/admin?section=assistant&view=reminders";
export const calendarQuestions=[{id:"calendar-today",label:"What is on our business calendar today?"},{id:"calendar-week",label:"What business activities are scheduled over the next seven days?"},{id:"calendar-overdue",label:"Which business deadlines and scheduled activities are overdue?"},{id:"reminder-latest",label:"What does our latest management reminder say?"}] as const;
export type CalendarQuestion=typeof calendarQuestions[number]["id"];
export const isCalendarQuestion=(q:string):q is CalendarQuestion=>calendarQuestions.some(v=>v.id===q);
