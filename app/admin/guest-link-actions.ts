"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {customers,emailValue} from "@/lib/customer-auth";
import {salesStaff,validProjectId} from "@/lib/customer-projects";
import {ideaRequests} from "@/lib/idea-requests";
import {orderRequests} from "@/lib/order-requests";
export async function linkGuestRequest(f:FormData){
 const staff=await salesStaff();if(!staff)redirect("/admin?error=forbidden");
 const kind=String(f.get("kind")||""),id=String(f.get("id")||""),reference=String(f.get("reference")||"").trim().toUpperCase();
 if(!["idea","order"].includes(kind)||!validProjectId(id)||!reference||f.get("ownershipConfirmed")!=="on")redirect("/admin?section=pipeline&error=invalid");
 let ok=false;
 try{
  const row=kind==="idea"?await (await ideaRequests()).findOne({_id:id,source:{$ne:"contact"},customerId:{$exists:false}}):await (await orderRequests()).findOne({_id:id,customerId:{$exists:false}});
  if(row&&row.reference===reference){
   const email=emailValue(row.customer.email);
   const customer=await (await customers()).findOne({_id:email,email,verified:true},{projection:{_id:1}});
   if(customer){
    const filter={_id:id,reference,"customer.email":row.customer.email,customerId:{$exists:false as const}};
    const update={$set:{customerId:customer._id,linkedAt:new Date(),linkedBy:staff._id}};
    const result=kind==="idea"?await (await ideaRequests()).updateOne({...filter,source:{$ne:"contact"}},update):await (await orderRequests()).updateOne(filter,update);
    ok=result.modifiedCount===1;
   }
  }
 }catch{console.error("Guest request linking failed");}
 revalidatePath("/account");revalidatePath("/admin");
 redirect("/admin?section="+(kind==="idea"?"ideas":"orders")+"&request="+encodeURIComponent(id)+"&"+(ok?"notice=guest-linked":"error=guest-link"));
}
