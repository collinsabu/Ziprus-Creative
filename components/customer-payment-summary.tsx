import Link from "next/link";
import {gbp} from "@/lib/customer-projects";
import type {PaymentSummary} from "@/lib/customer-payment-types";
import styles from "./customer-payment-summary.module.css";
const dateLabel=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)?value.split("-").reverse().join("/"):value;
export function CustomerPaymentSummary({summary,preview=false,quoteReference="",onlineAvailable=false}:{summary:PaymentSummary;preview?:boolean;quoteReference?:string;onlineAvailable?:boolean}){
 const contact=<Link className={styles.contact} href="/contact">Contact us about payment →</Link>;
 if(summary.state!=="ready"){
  const message=summary.state==="preparing"?"Your quotation has been accepted. Our team will confirm your billing details and payment arrangements.":summary.state==="cancelled"?"This project is cancelled. Please contact us to confirm any final settlement.":summary.state==="review"?"Your payment details are being reviewed. Please contact us before making a payment.":"Payment details are temporarily unavailable. Please try again later.";
  return <section className={styles.payment}><div className={styles.head}><h4>Payments</h4></div><p className={styles.note}>{message}</p>{!preview&&contact}</section>;
 }
 const s=summary,percent=Math.min(100,Math.max(0,s.paidPence/s.totalPence*100)),status=s.balancePence===0?"Paid in full":s.paidPence>0?"Part paid":"Awaiting payment";
 return <section className={styles.payment}>{preview&&<p className={styles.preview}>STAFF PREVIEW · SIMULATED PAYMENTS ONLY</p>}<div className={styles.head}><h4>Payments{quoteReference?" · "+quoteReference:""}</h4><span className={styles.state+(s.balancePence===0?" "+styles.paid:"")}>{status}</span></div>
 <div className={styles.grid}><div><span>Agreed total</span><strong>{gbp(s.totalPence)}</strong></div><div><span>{preview?"Simulated receipts":"Payments recorded"}</span><strong>{gbp(s.paidPence)}</strong></div><div><span>Deposit remaining</span><strong>{gbp(s.depositRemainingPence)}</strong></div><div><span>Outstanding balance</span><strong>{gbp(s.balancePence)}</strong></div></div>
 <div className={styles.progress} role="progressbar" aria-label="Recorded payment progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}><span style={{width:percent+"%"}}/></div><p className={styles.note}>{Math.round(percent)}% paid{s.depositPence>0?" · Required deposit "+gbp(s.depositPence):""}{s.dueDate&&s.balancePence>0?" · Balance due "+dateLabel(s.dueDate):""}</p>
 <details className={styles.history}><summary>Payment history ({s.history.length})</summary>{!s.history.length?<p className={styles.note}>No payments recorded yet.</p>:s.history.map(e=><div className={styles.entry} key={e.key}><div>{e.label}<br/><span>{dateLabel(e.date)}</span></div><strong>{gbp(e.amountPence)}</strong></div>)}</details>
 <p className={styles.note}>{preview?"This preview uses the quotation sandbox demonstration. No real money or billing entries are created.":s.balancePence===0?"Our records show the agreed amount has been received. This summary is not a formal invoice or bank receipt.":onlineAvailable?"Pay the approved amount using the secure payment section below.":"Online payment is not currently available. Please contact our team to confirm payment instructions. This summary is not a formal invoice."}</p>{!preview&&s.balancePence>0&&contact}</section>;
}
