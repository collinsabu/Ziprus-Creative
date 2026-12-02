import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {currentStaff,type Staff} from "@/lib/cms-auth";
export const supplierKinds=["Printing","Promotional merchandise","Clothing & textiles","Packaging","Technology","Delivery & logistics","Other"] as const;
export const purchaseStatuses=["requested","quoted","ordered","in-production","dispatched","received","cancelled"] as const;
export type PurchaseStatus=typeof purchaseStatuses[number];
export const purchaseLabels:Record<PurchaseStatus,string>={requested:"Quote requested",quoted:"Supplier quoted",ordered:"Ordered","in-production":"In production",dispatched:"Dispatched",received:"Received / fulfilled",cancelled:"Cancelled"};
export const transitions:Record<PurchaseStatus,PurchaseStatus[]>={requested:["requested","quoted","cancelled"],quoted:["quoted","ordered","cancelled"],ordered:["ordered","in-production","dispatched","received","cancelled"],"in-production":["in-production","dispatched","received","cancelled"],dispatched:["dispatched","received"],received:[],cancelled:[]};
export type Supplier={_id:string;name:string;kind:typeof supplierKinds[number];contact:string;email:string;phone:string;website:string;notes:string;active:boolean;revision:number;createdAt:Date;updatedAt:Date;updatedBy:string};
export type Purchase={_id:string;reference:string;jobId:string;jobReference:string;supplierId:string;supplierName:string;description:string;status:PurchaseStatus;costPence:number|null;dueDate:string;supplierReference:string;tracking:string;notes:string;revision:number;createdAt:Date;updatedAt:Date;updatedBy:string};
export const canManageProcurement=(s:Staff|null)=>!!s&&!s.mustChange&&["owner","manager"].includes(s.role);
export async function procurementStaff(){const s=await currentStaff();return canManageProcurement(s)?s:null;}
export async function suppliers(){return (await getDatabase()).collection<Supplier>("creative_suppliers");}
export async function purchases(){return (await getDatabase()).collection<Purchase>("creative_purchases");}
export const purchaseClosed=(p:Purchase)=>p.status==="received"||p.status==="cancelled";
export function parseSupplierCost(s:string){if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))return null;const [a,b=""]=s.split(".");const p=Number(a)*100+Number(b.padEnd(2,"0"));return Number.isSafeInteger(p)?p:null;}
