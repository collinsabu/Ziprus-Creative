import type {Metadata} from "next";
import {NewsletterConsentForm} from "@/components/newsletter-consent-form";
export const metadata:Metadata={title:"Confirm newsletter subscription",robots:{index:false,follow:false},referrer:"no-referrer"};
export default function ConfirmNewsletter(){return <div className="newsletter-preference-page"><h1>Confirm your subscription</h1><NewsletterConsentForm mode="confirm"/></div>;}
