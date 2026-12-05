// Browser-only, deterministic review of the selected message. No network access or persistence.
export type EmailReview={category:string;priority:"Review promptly"|"Normal review"|"Unknown";opportunity:string;summary:string[];requirements:{label:string;evidence:string}[];nextSteps:string[];draft:string;signals:string[]};
const groups=[
 {name:"Quotation / pricing enquiry",pattern:/\b(quot(?:e|ation|ations)|pricing|price list|how much|cost estimate|estimate|costs?)\b/i},
 {name:"Printing / merchandise enquiry",pattern:/\b(print(?:ing|ed|s)?|flyers?|business cards?|banners?|posters?|brochures?|mugs?|t-shirts?|stickers?|merchandise|signage|leaflets?)\b/i},
 {name:"Design / artwork",pattern:/\b(artwork|logo|design proof|proof approval|graphic design|branding|amendments?)\b/i},
 {name:"Website / software enquiry",pattern:/\b(website|web design|software|crm|erp|automation|ai integration|digital marketing|seo)\b/i},
 {name:"Existing order / project",pattern:/\b(order status|my order|our order|delivery status|tracking|dispatch|project update|order number)\b/i},
 {name:"Complaint / issue",pattern:/\b(complaint|damaged|incorrect|refund|defective|disappointed|not received|missing order|wrong item)\b/i},
 {name:"Supplier / other business contact",pattern:/\b(supplier|wholesale supply|manufacturer|trade account|reseller)\b/i}
];
const requirements=[
 {label:"Product or service",pattern:/\b(print(?:ing|ed|s)?|flyers?|business cards?|banners?|posters?|brochures?|mugs?|t-shirts?|stickers?|merchandise|signage|leaflets?|artwork|logo|branding|website|software|crm|erp|automation|seo|digital marketing)\b/i},
 {label:"Quantity",pattern:/\b\d[\d,]*\s*(?:pcs|pieces|units|copies|mugs|shirts|flyers|cards|banners|posters|stickers|items)\b|\b(?:quantity|qty)\s*[:=]?\s*\d/i},
 {label:"Dimensions / material",pattern:/\b(?:a[0-6]|gsm|mm|cm|inch(?:es)?|dimensions?|materials?|size|paper stock|finish)\b/i},
 {label:"Artwork / proof",pattern:/\b(artwork|logo|design files?|proof|mockup|print.ready|pdf)\b/i},
 {label:"Deadline / delivery",pattern:/\b(deadline|delivery|deliver|collect(?:ion)?|by monday|by tuesday|by wednesday|by thursday|by friday|by saturday|by sunday|tomorrow|today|next week|\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?)\b/i},
 {label:"Budget / price",pattern:/£\s*\d|\b(budget|quotation|quote|pricing|price|cost)\b/i}
];
const clip=(s:string,n=240)=>s.length>n?s.slice(0,n)+"…":s;
export function reviewEmail(subject:string,body:string,limited:boolean):EmailReview{
 const text=(subject+"\n"+body).slice(0,26000),lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 // Exact source excerpts are suggestions to check, not verified customer intent.
 const categories=groups.filter(g=>g.pattern.test(text)).map(g=>g.name);
 const prioritySignals=lines.filter(l=>/\b(urgent|asap|immediately|today|tomorrow|overdue|complaint|refund|damaged|not received|deadline)\b/i.test(l)).slice(0,3).map(l=>clip(l));
 const evidence=requirements.flatMap(r=>{const line=lines.find(l=>r.pattern.test(l));return line?[{label:r.label,evidence:clip(line)}]:[];});
 const isComplaint=categories.includes("Complaint / issue"),isExisting=categories.includes("Existing order / project"),isSupplier=categories.includes("Supplier / other business contact"),isQuote=categories.includes("Quotation / pricing enquiry");
 const possible=categories.some(c=>["Quotation / pricing enquiry","Printing / merchandise enquiry","Design / artwork","Website / software enquiry"].includes(c));
 const category=isComplaint?"Complaint / issue":isExisting?"Existing order / project":isQuote?"Quotation / pricing enquiry":categories[0]||"Unclassified";
 const opportunity=possible&&!isComplaint&&!isExisting&&!isSupplier?"Possible sales enquiry — confirm customer intent.":"No clear new sales opportunity identified.";
 const missing=["Product or service","Quantity","Dimensions / material","Artwork / proof","Deadline / delivery"].filter(label=>!evidence.some(e=>e.label===label));
 const nextSteps=isComplaint?["Verify the order and reported issue before making promises.","Escalate to the appropriate team and agree the next update."]:isExisting?["Check the order or project record before responding.","Confirm the current status and any next action."]:possible?["Confirm the requested scope and whether the sender is a potential customer.",...(missing.length?["Clarify relevant missing details: "+missing.join(", ")+"."]:[]),"Prepare a quotation only after confirming specifications and pricing."]:["Read the original message and confirm the sender’s purpose before responding."];
 const draft=isComplaint?"Hello,\n\nThank you for bringing this to our attention. We are sorry to hear about the issue. Please share the relevant order reference and any details that will help us investigate. We will review the information before confirming the next steps.":isExisting?"Hello,\n\nThank you for your message. We will review the relevant order or project details before confirming the current position and next steps. Please share your reference if available.":possible?"Hello,\n\nThank you for contacting Ziprus Creative. We would be pleased to discuss your requirements. Please confirm any outstanding details about the product or service, quantities, artwork, specifications and preferred timescale, where relevant. We can then review your request and advise on the next steps.":"Hello,\n\nThank you for your message. We will review the information you have provided. Please let us know if there are any further details we should consider.";
 return {category,priority:!body.trim()?"Unknown":prioritySignals.length?"Review promptly":"Normal review",opportunity,summary:[...lines.slice(0,1).map(l=>"Subject: "+clip(l)),...lines.slice(1,4).map(l=>clip(l)),...(limited?["Preview is incomplete: check original email in webmail."]:[])],requirements:evidence,nextSteps,draft,signals:prioritySignals};
}
