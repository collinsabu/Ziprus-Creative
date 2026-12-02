import {CustomerDashboard} from "@/components/customer-dashboard";
export default async function AccountSection({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<{message?:string}>}){return <CustomerDashboard section={(await params).section} message={(await searchParams).message}/>;}
