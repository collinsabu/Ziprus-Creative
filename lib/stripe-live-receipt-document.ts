import type {CommercialReceipt} from "./stripe-live-receipt-plan";
const money=(n:number)=>new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(n/100);
export function receiptFields(r:CommercialReceipt){
 return [["Receipt reference",r.reference],["Quotation",r.quoteReference],["Payment type",r.purpose==="deposit"?"Deposit":"Remaining balance"],["Payment date (UTC)",r.paymentDate],["Original card payment",money(r.amountPence)],["Refunds recorded to date",money(r.refundPence)],["Net recorded for this payment",money(r.netPence)],["First recorded (UTC)",r.recordedAt]];
}
export function commercialReceiptPdf(r:CommercialReceipt){
 const ops:string[]=[],escape=(s:string)=>s.replace(/[\u00a0\u202f]/g," ").replace(/[^\x20-\x7e£]/g,"?").replace(/[\\()]/g,"\\$&").replace(/£/g,"\\243");
 const rect=(x:number,y:number,w:number,h:number,c:string)=>ops.push(c+" rg "+x+" "+y+" "+w+" "+h+" re f");
 const tx=(x:number,y:number,size:number,s:string,bold=false,c="0.063 0.114 0.239")=>ops.push("BT /"+(bold?"F2":"F1")+" "+size+" Tf "+c+" rg 1 0 0 1 "+x+" "+y+" Tm ("+escape(s)+") Tj ET");
 rect(0,0,595,842,"1 1 1");tx(42,784,25,"ZIPRUS",true);tx(150,784,25,"CREATIVE",true,"0.027 0.353 0.608");tx(42,761,9,"PRINT | DESIGN | TECHNOLOGY | DIGITAL SOLUTIONS");
 rect(42,740,511,5,"0.031 0.749 0.808");rect(42,655,511,85,"0.063 0.114 0.239");tx(60,710,11,"VERIFIED CARD PAYMENT",true,"0.70 0.92 0.96");tx(60,676,27,"Payment receipt",true,"1 1 1");
 rect(42,562,511,74,"0.94 0.97 0.99");tx(58,613,11,"Original payment received");tx(58,577,29,money(r.amountPence),true);tx(330,593,12,"GBP | "+(r.purpose==="deposit"?"Deposit":"Balance"),true);
 receiptFields(r).forEach(([label,value],i)=>{const y=531-i*36;tx(48,y,10,label,false,"0.32 0.39 0.48");tx(221,y,10,value,true);rect(42,y-12,511,.6,"0.88 0.91 0.94");});
 tx(42,209,11,"This receipt records a verified card payment, not a VAT invoice.");
 tx(42,190,10,"Refund figures reflect the recorded ledger at generation; later changes may apply.");
 tx(42,171,10,"Not evidence of bank payout settlement. Sign in to view current payment history.");
 rect(42,85,511,1,"0.85 0.89 0.93");tx(42,63,11,"Ziprus Creative | Cardiff, Wales",true);tx(42,46,10,"zipruscreative.co.uk");
 const stream=ops.join("\n")+"\n",objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream"];
 let pdf="%PDF-1.4\n",offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(pdf.length);pdf+=(i+1)+" 0 obj\n"+objects[i]+"\nendobj\n";}const xref=pdf.length;return pdf+"xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
}
