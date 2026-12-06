import {StatusToast} from "@/app/admin/admin-toasts";
import Link from "next/link";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import type {Metadata} from "next";
import {orderRequests} from "@/lib/order-requests";
import {safeMedia} from "@/lib/shop-catalogue";
import {mediaUrl} from "@/lib/brand-media";
import {IdeaArtwork} from "@/components/idea-form";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Order Confirmation",robots:{index:false,follow:false},referrer:"no-referrer"};
function Icon({kind}:{kind:"home"|"mail"|"package"|"headset"|"plus"}){return <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{kind==="home"?<><path d="m2 15 14-12 14 12M6 13v16h7V19h6v10h7V13"/></>:kind==="mail"?<><rect x="3" y="6" width="26" height="20" rx="2"/><path d="m4 8 12 10L28 8"/></>:kind==="package"?<><path d="m16 2 13 7v15l-13 7-13-7V9Zm-13 7 13 7 13-7M16 16v15M10 5l13 7v8"/></>:kind==="headset"?<><path d="M5 16v-3a11 11 0 0 1 22 0v3M27 24c0 4-4 5-9 5"/><rect x="2" y="14" width="6" height="11" rx="2"/><rect x="24" y="14" width="6" height="11" rx="2"/></>:<path d="M16 5v22M5 16h22"/>}</svg>;}
const designLabels:Record<string,string>={ready:"Artwork supplied by customer",help:"Design support requested",discuss:"Design to be discussed"};
export default async function OrderConfirmation(){
 const receipt=(await cookies()).get("zc_order_receipt")?.value||"";
 const match=/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\.(ZC-[A-F0-9]{12})$/i.exec(receipt);
 if(!match)redirect("/basket");
 const order=await (await orderRequests()).findOne({_id:match[1],reference:match[2],createdAt:{$gte:new Date(Date.now()-86400000)}},{projection:{reference:1,items:1}});
 if(!order)redirect("/basket");
 return <div className="receipt-page"><StatusToast noticeKey={"order-received:"+order.reference} notice={{kind:"success",title:"Order request received",message:"No payment has been taken. Our team will contact you."}}/><div className="receipt-shell">
 <nav className="shop-breadcrumb" aria-label="Breadcrumb"><Link href="/" aria-label="Home"><Icon kind="home"/></Link><Link href="/shop">Shop</Link><span aria-hidden="true">›</span><strong aria-current="page">Order Confirmation</strong></nav>
 <section className="receipt-hero"><div className="receipt-intro"><span className="receipt-success"><svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="m15 33 12 12 24-26" stroke="white" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/></svg></span><div><div className="receipt-heading"><h1>Order Received!</h1><p>Thank you for your order.</p></div><p className="receipt-message">We have received your request and our team will contact you shortly to confirm the details, design, pricing and next steps.</p></div></div><div className="receipt-art"><IdeaArtwork url={mediaUrl("confirmation")} fallback={mediaUrl("shop")}/></div></section>
 <section className="receipt-reference" aria-label="Your reference number"><span className="receipt-round green"><Icon kind="mail"/></span><h2>Your Reference Number</h2><strong>{order.reference}</strong></section>
 <section className="receipt-summary"><h2><Icon kind="package"/> Order Summary</h2>{order.items.map((item,i)=><article className="receipt-item" key={item.id+"-"+i}>{item.imageUrl&&safeMedia(item.imageUrl)?<img src={item.imageUrl} alt={item.name} width={200} height={120}/>:<span className="receipt-item-placeholder"><Icon kind="package"/></span>}<div><h3>{item.name}</h3>{item.description&&<p>{item.description}</p>}{[item.colour,item.printType,designLabels[item.design]].filter(Boolean).length>0&&<p className="receipt-options">{[item.colour,item.printType,designLabels[item.design]].filter(Boolean).join(" · ")}</p>}</div><strong className="receipt-quantity">× {item.quantity}</strong></article>)}</section>
 <section className="receipt-next"><span className="receipt-round"><Icon kind="headset"/></span><h2>What Happens Next?</h2><p>A member of our team will contact you shortly to discuss your design, confirm the final price and delivery details. No online payment has been taken.</p></section>
 <div className="receipt-actions"><Link className="receipt-primary" href="/shop"><Icon kind="home"/> Continue Shopping</Link><Link className="receipt-secondary" href="/shop/submit-idea?source=order-confirmation"><Icon kind="plus"/> Place Another Order / Enquiry</Link></div>
 </div><div className="receipt-wave" aria-hidden="true"><svg viewBox="0 0 1400 90" preserveAspectRatio="none"><path d="M0 55Q95 0 270 55T720 90H0Z" fill="#00abb1"/><path d="M580 90Q1020 90 1400 10V90Z" fill="#9de7f0"/><path d="M1020 90Q1240 76 1400 30V90Z" fill="#064681"/></svg></div></div>;
}
